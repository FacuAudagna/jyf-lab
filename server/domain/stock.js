// Dominio de afectación de stock de productos por orden (corrección del Sprint 4).
//
// Magnitudes (en centésimos dentro de este módulo):
//   saldo (products.current_stock) = unidades libres - compromisos pendientes. Puede ser negativo.
//   Por renglón (order_stock_lines):
//     demand    demanda del ciclo de producción vigente (0 fuera de producción)
//     backed    unidades respaldadas afectadas a la orden en el ciclo vigente
//     pending   faltante: comprometido sin cobertura
//     conserved unidades útiles conservadas para esta orden fuera del stock general
//   Invariantes: backed + pending = demand; demand = 0 o conserved = 0; todo >= 0.
//   Mientras haya faltantes de un producto no quedan unidades libres: saldo + pendientes <= 0.
//
// Orden de bloqueos: mutex de inventario (advisory lock) -> orden(es) -> productos por id.
// Todas las operaciones se ejecutan dentro de la transacción del cliente recibido.

const { toCents, fromCents, parseQtyInput, centsToNumber } = require('./qty');
const { DomainError, ConfirmationRequired } = require('./errors');
const crypto = require('crypto');
const { recordProductMovement } = require('../db/stockMovements');
const { DELIVERED_IN_CYCLE_SQL } = require('../db/migrations/002_stock_delivery_and_operation_scope');

const STOCK_LOCK_KEY = 240002;
const PRODUCTION_STATUSES = ['en_produccion', 'completado', 'entregado'];
const NON_ACTIVE_STATUSES = ['pendiente', 'en_diseno', 'cancelado'];
const OPERATION_KEY_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;

const fmt = (cents) => {
  const text = fromCents(cents).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  return text.replace('.', ',');
};
const num = centsToNumber;

// ── Transacción y bloqueos ──

const beginStockTransaction = async (client) => {
  await client.query('BEGIN');
  await client.query("SET LOCAL lock_timeout = '8s'");
  await client.query('SELECT pg_advisory_xact_lock($1)', [STOCK_LOCK_KEY]);
};

const lockOrder = async (client, idOrder) => {
  const res = await client.query('SELECT * FROM orders WHERE id_order = $1 FOR UPDATE', [idOrder]);
  if (res.rows.length === 0) throw new DomainError(404, 'ORDER_NOT_FOUND', 'Orden no encontrada.');
  return res.rows[0];
};

// Rechaza confirmaciones preparadas sobre una versión anterior de la orden
const assertOrderVersion = (order, expected) => {
  if (expected === undefined || expected === null || expected === '') return;
  const version = Number(expected);
  if (!Number.isInteger(version) || version < 0) {
    throw new DomainError(400, 'INVALID_VERSION', 'La versión indicada de la orden no es válida.');
  }
  if (version !== order.row_version) {
    throw new DomainError(409, 'STALE_ORDER_STATE',
      `La orden ${order.order_number} cambió desde que abriste esta pantalla. Volvé a abrirla para ver su situación actual.`,
      { current_version: order.row_version, current_status: order.status });
  }
};

const bumpOrderVersion = (client, idOrder) =>
  client.query('UPDATE orders SET row_version = row_version + 1 WHERE id_order = $1', [idOrder]);

const lockProducts = async (client, ids) => {
  const unique = [...new Set(ids)].sort((a, b) => a - b);
  const res = await client.query(`
    SELECT id_product, name, unit_of_measurement, current_stock, minimum_stock
    FROM products WHERE id_product = ANY($1::int[])
    ORDER BY id_product
    FOR UPDATE
  `, [unique]);
  return new Map(res.rows.map(p => [p.id_product, {
    id_product: p.id_product,
    name: p.name,
    unit: p.unit_of_measurement || 'unid.',
    balance: toCents(p.current_stock),
    minimum: toCents(p.minimum_stock)
  }]));
};

// ── Idempotencia ──

const parseOperationKey = (value) => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !OPERATION_KEY_PATTERN.test(value)) {
    throw new DomainError(400, 'INVALID_REQUEST_ID', 'El identificador de la operación no es válido.');
  }
  return value;
};

// JSON con claves ordenadas: la misma intención produce siempre la misma huella
const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().filter(k => value[k] !== undefined)
      .map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};

// Huella del tipo de operación y del contenido significativo (sin la propia clave)
const requestFingerprint = (type, body = {}) => {
  const { request_id: _ignored, ...rest } = body || {};
  return crypto.createHash('sha256').update(`${type}|${canonical(rest)}`).digest('hex');
};

// Busca una operación ya aplicada con esa clave. Solo la reproduce si coinciden alcance (orden o
// producto), tipo, actor y huella; una reutilización incompatible se rechaza sin modificar nada.
const findOperation = async (client, key, { scopeType, scopeId, type, userId, fingerprint }) => {
  if (!key) return null;
  const res = await client.query(
    `SELECT response, scope_type, scope_id, operation_type, created_by, request_fingerprint
     FROM stock_operations WHERE operation_key = $1`,
    [key]
  );
  const row = res.rows[0];
  if (!row) return null;
  const matches = row.scope_type === scopeType
    && Number(row.scope_id) === Number(scopeId)
    && row.operation_type === type
    && Number(row.created_by) === Number(userId)
    && row.request_fingerprint === fingerprint;
  if (!matches) {
    throw new DomainError(409, 'REQUEST_ID_CONFLICT',
      'El identificador de la operación ya se usó para otra solicitud. No se aplicaron cambios; volvé a abrir la pantalla para generar una operación nueva.');
  }
  return row.response;
};

const saveOperation = (client, key, { scopeType, scopeId, type, response, userId, fingerprint }) => {
  if (!key) return null;
  return client.query(
    `INSERT INTO stock_operations
       (operation_key, id_order, operation_type, response, created_by, scope_type, scope_id, request_fingerprint)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [key, scopeType === 'order' ? scopeId : null, type, JSON.stringify(response), userId || null, scopeType, scopeId, fingerprint]
  );
};

// ── Lectura de renglones ──

const loadOrderLines = async (client, idOrder) => {
  const res = await client.query(`
    SELECT op.id_order_product, op.id_product, op.quantity,
           p.name, p.unit_of_measurement,
           (sl.id_order_product IS NOT NULL) AS has_state,
           sl.demand_qty, sl.backed_qty, sl.pending_qty, sl.conserved_qty, sl.pending_since, sl.delivered_qty
    FROM order_products op
    JOIN products p ON p.id_product = op.id_product
    LEFT JOIN order_stock_lines sl ON sl.id_order_product = op.id_order_product
    WHERE op.id_order = $1
    ORDER BY op.id_order_product
  `, [idOrder]);
  return res.rows.map(r => ({
    id_order_product: r.id_order_product,
    id_product: r.id_product,
    name: r.name,
    unit: r.unit_of_measurement || 'unid.',
    quantity: toCents(r.quantity),
    has_state: r.has_state,
    demand: toCents(r.demand_qty),
    backed: toCents(r.backed_qty),
    pending: toCents(r.pending_qty),
    conserved: toCents(r.conserved_qty),
    delivered: toCents(r.delivered_qty),
    pending_since: r.pending_since
  }));
};

// Representación pública de un renglón (números para el frontend)
const publicLine = (l) => ({
  id_order_product: l.id_order_product,
  id_product: l.id_product,
  name: l.name,
  unit: l.unit,
  quantity: num(l.quantity),
  has_state: l.has_state,
  demand_qty: num(l.demand),
  backed_qty: num(l.backed),
  pending_qty: num(l.pending),
  conserved_qty: num(l.conserved),
  delivered_qty: num(l.delivered)
});

// ── Escrituras básicas ──

// values.delivered: unidades entregadas al cliente en el ciclo vigente (0 al salir del ciclo)
const saveLine = (client, idOrder, line, values) => client.query(`
  INSERT INTO order_stock_lines
    (id_order_product, id_order, id_product, demand_qty, backed_qty, pending_qty, conserved_qty, pending_since, delivered_qty, updated_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7,
          CASE WHEN $6::numeric > 0 THEN COALESCE($8::timestamp, CURRENT_TIMESTAMP) ELSE NULL END,
          $9, CURRENT_TIMESTAMP)
  ON CONFLICT (id_order_product) DO UPDATE SET
    demand_qty = EXCLUDED.demand_qty,
    backed_qty = EXCLUDED.backed_qty,
    pending_qty = EXCLUDED.pending_qty,
    conserved_qty = EXCLUDED.conserved_qty,
    pending_since = EXCLUDED.pending_since,
    delivered_qty = EXCLUDED.delivered_qty,
    updated_at = CURRENT_TIMESTAMP
`, [
  line.id_order_product, idOrder, line.id_product,
  fromCents(values.demand), fromCents(values.backed), fromCents(values.pending), fromCents(values.conserved),
  values.pending > 0 ? (values.pendingSince || null) : null,
  fromCents(values.delivered || 0)
]);

const recordEvent = (client, { idOrder, line = null, idProduct = null, type, qty = 0, idMovement = null, opKey = null, notes = null, userId = null }) =>
  client.query(`
    INSERT INTO order_stock_events
      (id_order, id_order_product, id_product, event_type, quantity, id_movement, operation_key, notes, created_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  `, [idOrder, line?.id_order_product || null, line?.id_product || idProduct, type, fromCents(qty), idMovement, opKey, notes, userId]);

// Cambia el saldo de un producto bloqueado y registra el movimiento correspondiente
const changeBalance = async (client, product, delta, type, { reason, idOrder = null, userId = null }) => {
  const previous = product.balance;
  const next = previous + delta;
  await client.query(
    'UPDATE products SET current_stock = $1, updated_at = CURRENT_TIMESTAMP WHERE id_product = $2',
    [fromCents(next), product.id_product]
  );
  const idMovement = await recordProductMovement(client, {
    idProduct: product.id_product,
    type,
    quantity: fromCents(delta),
    previousStock: fromCents(previous),
    newStock: fromCents(next),
    reason,
    idOrder,
    userId
  });
  product.balance = next;
  return idMovement;
};

// ── Validación de distribuciones por renglón ──

const FIELD_LABELS = {
  return_qty: 'Devueltas al stock',
  conserve_qty: 'Conservadas para la orden',
  discard_qty: 'No utilizables',
  reuse_qty: 'Útiles para retomar',
  backed_qty: 'Unidades respaldadas',
  conserved_qty: 'Unidades conservadas'
};

// entries: [{ id_order_product, <fields> }]. requiredLines: renglones que deben tener entrada.
// check(line, values) devuelve un mensaje de error o null. Junta todos los errores por campo.
const parseLineEntries = (entries, lines, { fields, requiredLines, allowedLines = requiredLines, check }) => {
  if (entries !== undefined && entries !== null && !Array.isArray(entries)) {
    throw new DomainError(400, 'INVALID_TREATMENT', 'El detalle por renglón debe ser una lista.');
  }
  const list = entries || [];
  const byId = new Map(lines.map(l => [l.id_order_product, l]));
  const result = new Map();
  const fieldErrors = [];

  for (const entry of list) {
    const id = Number(entry?.id_order_product);
    if (!Number.isInteger(id) || !byId.has(id)) {
      throw new DomainError(400, 'INVALID_TREATMENT', 'El detalle incluye un renglón que no pertenece a la orden.');
    }
    if (result.has(id)) {
      throw new DomainError(400, 'INVALID_TREATMENT', 'El detalle incluye un renglón repetido.');
    }
    const line = byId.get(id);
    const values = {};
    let invalid = false;
    for (const field of fields) {
      try {
        values[field] = parseQtyInput(entry[field] ?? 0, `${FIELD_LABELS[field] || field} (${line.name})`);
      } catch (err) {
        invalid = true;
        fieldErrors.push({ id_order_product: id, field, message: err.message });
      }
    }
    result.set(id, values);
    if (!invalid && check) {
      const message = check(line, values);
      if (message) fieldErrors.push({ id_order_product: id, field: null, message });
    }
  }

  for (const line of requiredLines) {
    if (!result.has(line.id_order_product)) {
      fieldErrors.push({ id_order_product: line.id_order_product, field: null, message: `Falta indicar el tratamiento de ${line.name}.` });
    }
  }
  for (const [id, values] of result) {
    const line = byId.get(id);
    if (!allowedLines.includes(line) && Object.values(values).some(v => v > 0)) {
      fieldErrors.push({ id_order_product: id, field: null, message: `${line.name} no tiene unidades para distribuir.` });
    }
  }

  if (fieldErrors.length > 0) {
    throw new DomainError(400, 'INVALID_TREATMENT', fieldErrors[0].message, { field_errors: fieldErrors });
  }
  return result;
};

// ── Cobertura de faltantes con unidades libres ──

// Asigna unidades libres del producto a faltantes pendientes, por antigüedad del compromiso
// e identificador. No modifica el saldo: esa demanda ya estaba descontada.
const allocatePending = async (client, product, { userId = null, source, opKey = null }) => {
  const res = await client.query(`
    SELECT sl.id_order_product, sl.id_order, sl.id_product, sl.demand_qty, sl.backed_qty, sl.pending_qty,
           sl.conserved_qty, sl.pending_since, sl.delivered_qty, o.order_number
    FROM order_stock_lines sl
    JOIN orders o ON o.id_order = sl.id_order
    WHERE sl.id_product = $1 AND sl.pending_qty > 0
    ORDER BY sl.pending_since ASC, sl.id_order_product ASC
    FOR UPDATE OF sl
  `, [product.id_product]);
  const totalPending = res.rows.reduce((acc, r) => acc + toCents(r.pending_qty), 0);
  const free = product.balance + totalPending;
  if (totalPending === 0 || free <= 0) return [];

  let remaining = Math.min(free, totalPending);
  const covered = [];
  for (const row of res.rows) {
    if (remaining <= 0) break;
    const pending = toCents(row.pending_qty);
    const qty = Math.min(pending, remaining);
    const line = { id_order_product: row.id_order_product, id_product: row.id_product };
    await saveLine(client, row.id_order, line, {
      demand: toCents(row.demand_qty),
      backed: toCents(row.backed_qty) + qty,
      pending: pending - qty,
      conserved: toCents(row.conserved_qty),
      pendingSince: row.pending_since,
      delivered: toCents(row.delivered_qty)
    });
    const idMovement = await recordProductMovement(client, {
      idProduct: product.id_product,
      type: 'cobertura',
      quantity: '0.00',
      previousStock: fromCents(product.balance),
      newStock: fromCents(product.balance),
      allocatedQty: fromCents(qty),
      reason: `Cobertura del faltante de ${row.order_number}: ${fmt(qty)} ${product.unit} respaldadas por ${source}. Sin cambio de saldo.`,
      idOrder: row.id_order,
      userId
    });
    await recordEvent(client, {
      idOrder: row.id_order, line, type: 'cobertura', qty, idMovement, opKey, userId,
      notes: `Respaldado por ${source}.`
    });
    await bumpOrderVersion(client, row.id_order);
    covered.push({ id_order: row.id_order, order_number: row.order_number, quantity: num(qty), remaining_pending: num(pending - qty) });
    remaining -= qty;
  }
  return covered;
};

const pendingTotalFor = async (client, idProduct) => {
  const res = await client.query(
    'SELECT COALESCE(SUM(pending_qty), 0) AS total FROM order_stock_lines WHERE id_product = $1',
    [idProduct]
  );
  return toCents(res.rows[0].total);
};

// ── Entrada en producción ──

const assertNoReview = (order, lines) => {
  if (order.stock_review_required) {
    throw new DomainError(409, 'ORDER_STOCK_REVIEW_PENDING',
      `La orden ${order.order_number} tiene datos de inventario anteriores a la corrección pendientes de conciliación. Un administrador debe conciliarla antes de continuar.`);
  }
  if (PRODUCTION_STATUSES.includes(order.status) && lines.some(l => !l.has_state || l.demand !== l.quantity)) {
    throw new DomainError(409, 'ORDER_STOCK_REVIEW_PENDING',
      `La orden ${order.order_number} no tiene registrada su afectación de stock. Requiere conciliación de un administrador.`);
  }
};

// Afecta la demanda del renglón: reutiliza lo conservado útil y descuenta solo lo nuevo.
// Sin cobertura suficiente exige confirmación explícita (allowNegative).
const enterProduction = async (client, order, { userId, allowNegative, reason, opKey = null }) => {
  const lines = await loadOrderLines(client, order.id_order);
  if (lines.length === 0) {
    throw new DomainError(400, 'ORDER_WITHOUT_ITEMS', 'La orden no tiene productos para pasar a producción.');
  }
  if (order.stock_review_required) assertNoReview(order, lines);
  const products = await lockProducts(client, lines.map(l => l.id_product));

  // Renglones repetidos del mismo producto (datos anteriores) comparten el disponible sin contarlo dos veces
  const availableLeft = new Map([...products.values()].map(p => [p.id_product, Math.max(p.balance, 0)]));
  const plan = lines.map((line) => {
    const product = products.get(line.id_product);
    if (line.demand > 0) {
      throw new DomainError(409, 'ORDER_ALREADY_AFFECTED', `La orden ${order.order_number} ya tiene stock afectado para ${line.name}.`);
    }
    if (line.conserved > line.quantity) {
      throw new DomainError(409, 'CONSERVED_EXCEEDS_DEMAND',
        `${line.name} tiene más unidades conservadas (${fmt(line.conserved)}) que la cantidad pedida. Liberá el excedente antes de producir.`);
    }
    const reuse = line.conserved;
    const needed = line.quantity - reuse;
    const available = availableLeft.get(product.id_product);
    const covered = Math.min(needed, available);
    availableLeft.set(product.id_product, available - covered);
    return { line, product, reuse, needed, available, covered, pending: needed - covered };
  });

  const stockCheck = plan.map(p => ({
    id_order_product: p.line.id_order_product,
    id_product: p.product.id_product,
    name: p.product.name,
    unit: p.product.unit,
    current_stock: num(p.product.balance),
    demand: num(p.line.quantity),
    reused: num(p.reuse),
    required: num(p.needed),
    available: num(p.available),
    missing: num(p.pending)
  }));
  const missing = stockCheck.filter(it => it.missing > 0);
  if (missing.length > 0 && !allowNegative) {
    throw new ConfirmationRequired(
      'INSUFFICIENT_STOCK',
      `No hay stock suficiente para pasar la orden ${order.order_number} a EN PRODUCCIÓN.`,
      { missing, stock_check: stockCheck }
    );
  }

  const criticalWarnings = [];
  for (const p of plan) {
    let idMovement = null;
    if (p.needed > 0) {
      const detail = p.pending > 0
        ? ` Confirmado con faltante: ${fmt(p.covered)} respaldadas y ${fmt(p.pending)} ${p.product.unit} pendientes.`
        : '';
      const reuseDetail = p.reuse > 0 ? ` Reutiliza ${fmt(p.reuse)} conservadas.` : '';
      idMovement = await changeBalance(client, p.product, -p.needed, 'consumo', {
        reason: `${reason}${reuseDetail}${detail}`,
        idOrder: order.id_order,
        userId
      });
    }
    await saveLine(client, order.id_order, p.line, {
      demand: p.line.quantity,
      backed: p.reuse + p.covered,
      pending: p.pending,
      conserved: 0
    });
    if (p.reuse > 0) {
      await recordEvent(client, { idOrder: order.id_order, line: p.line, type: 'reutilizacion', qty: p.reuse, opKey, userId,
        notes: 'Unidades conservadas reutilizadas sin nuevo descuento.' });
    }
    if (p.covered > 0) {
      await recordEvent(client, { idOrder: order.id_order, line: p.line, type: 'afectacion', qty: p.covered, idMovement, opKey, userId,
        notes: 'Unidades libres afectadas a la orden.' });
    }
    if (p.pending > 0) {
      await recordEvent(client, { idOrder: order.id_order, line: p.line, type: 'faltante', qty: p.pending, idMovement, opKey, userId,
        notes: 'Compromiso confirmado sin cobertura («Avanzar igual»).' });
    }
    if (p.needed > 0 && p.product.balance <= p.product.minimum) {
      criticalWarnings.push({ name: p.product.name, current_stock: num(p.product.balance), minimum_stock: num(p.product.minimum) });
    }
  }
  return {
    criticalWarnings,
    shortItems: missing,
    reused: stockCheck.filter(it => it.reused > 0)
  };
};

// ── Salida del ciclo de producción (cancelación o retroceso a Pendiente/En Diseño) ──

const exitProduction = async (client, order, { userId, treatment, workshopConfirmed, label, opKey = null }) => {
  const lines = await loadOrderLines(client, order.id_order);
  assertNoReview(order, lines);
  const requiredLines = lines.filter(l => l.backed > 0);
  const decisions = parseLineEntries(treatment, lines, {
    fields: ['return_qty', 'conserve_qty', 'discard_qty'],
    requiredLines,
    check: (line, v) => {
      const total = v.return_qty + v.conserve_qty + v.discard_qty;
      return total !== line.backed
        ? `${line.name}: la distribución suma ${fmt(total)} y debe explicar las ${fmt(line.backed)} ${line.unit} respaldadas.`
        : null;
    }
  });

  // Unidades entregadas en este ciclo: siguen fuera del taller aunque la orden haya retrocedido
  // desde Entregado. Devolverlas o conservarlas requiere declarar su regreso.
  const deliveredBack = (line) => {
    const d = decisions.get(line.id_order_product);
    return line.delivered > 0 && d ? d.return_qty + d.conserve_qty : 0;
  };
  const needsDeclaration = lines.some(l => deliveredBack(l) > 0);
  if (needsDeclaration && workshopConfirmed !== true) {
    throw new DomainError(400, 'WORKSHOP_CONTROL_REQUIRED',
      'Para devolver o conservar unidades de un pedido entregado, confirmá que están efectivamente bajo control del taller.');
  }

  const products = await lockProducts(client, lines.map(l => l.id_product));
  const summary = { refunded: [], released: [], conserved: [], discarded: [] };
  const returnedProducts = [];

  for (const line of lines) {
    const product = products.get(line.id_product);
    const d = decisions.get(line.id_order_product) || { return_qty: 0, conserve_qty: 0, discard_qty: 0 };
    if (line.pending > 0) {
      const idMovement = await changeBalance(client, product, line.pending, 'liberacion', {
        reason: `${label}: se libera el compromiso sin cobertura de ${fmt(line.pending)} ${line.unit}. No son unidades físicas devueltas.`,
        idOrder: order.id_order, userId
      });
      await recordEvent(client, { idOrder: order.id_order, line, type: 'liberacion', qty: line.pending, idMovement, opKey, userId,
        notes: 'Faltante liberado al cerrar el compromiso.' });
      summary.released.push({ name: line.name, quantity: num(line.pending), unit: line.unit });
    }
    if (deliveredBack(line) > 0) {
      await recordEvent(client, { idOrder: order.id_order, line, type: 'devolucion_declarada', qty: deliveredBack(line), opKey, userId,
        notes: 'Unidades entregadas al cliente declaradas otra vez bajo control del taller.' });
    }
    if (d.return_qty > 0) {
      const idMovement = await changeBalance(client, product, d.return_qty, 'reintegro', {
        reason: `${label}: ${fmt(d.return_qty)} ${line.unit} devueltas al stock general por ser reutilizables.`,
        idOrder: order.id_order, userId
      });
      await recordEvent(client, { idOrder: order.id_order, line, type: 'devolucion', qty: d.return_qty, idMovement, opKey, userId,
        notes: 'Devueltas al stock general.' });
      summary.refunded.push({ name: line.name, quantity: num(d.return_qty), unit: line.unit });
      returnedProducts.push(product);
    }
    if (d.conserve_qty > 0) {
      await recordEvent(client, { idOrder: order.id_order, line, type: 'conservacion', qty: d.conserve_qty, opKey, userId,
        notes: 'Conservadas para retomar esta orden, fuera del stock general.' });
      summary.conserved.push({ name: line.name, quantity: num(d.conserve_qty), unit: line.unit });
    }
    if (d.discard_qty > 0) {
      await recordEvent(client, { idOrder: order.id_order, line, type: 'descarte', qty: d.discard_qty, opKey, userId,
        notes: 'No utilizables: consumidas, dañadas o perdidas. No vuelven al inventario.' });
      summary.discarded.push({ name: line.name, quantity: num(d.discard_qty), unit: line.unit });
    }
    if (line.has_state) {
      await saveLine(client, order.id_order, line, { demand: 0, backed: 0, pending: 0, conserved: line.conserved + d.conserve_qty });
    }
  }

  summary.covered = [];
  for (const product of returnedProducts) {
    summary.covered.push(...await allocatePending(client, product, { userId, source: `un reintegro de ${order.order_number}`, opKey }));
  }
  return summary;
};

// ── Decisiones sobre unidades conservadas ──

// Al reactivar: por renglón conservado, cuántas siguen útiles, cuántas vuelven al stock y cuántas se descartan.
const applyConservedDecision = async (client, order, { userId, entries, mode, label, opKey = null }) => {
  const lines = await loadOrderLines(client, order.id_order);
  const conservedLines = lines.filter(l => l.conserved > 0);
  const isReactivation = mode === 'reactivation';
  const fields = isReactivation ? ['reuse_qty', 'return_qty', 'discard_qty'] : ['return_qty', 'discard_qty'];
  const decisions = parseLineEntries(entries, lines, {
    fields,
    requiredLines: isReactivation ? conservedLines : [],
    allowedLines: conservedLines,
    check: (line, v) => {
      const total = (v.reuse_qty || 0) + v.return_qty + v.discard_qty;
      if (isReactivation && total !== line.conserved) {
        return `${line.name}: la decisión suma ${fmt(total)} y debe explicar las ${fmt(line.conserved)} ${line.unit} conservadas.`;
      }
      if (!isReactivation && total > line.conserved) {
        return `${line.name}: no se pueden liberar más de las ${fmt(line.conserved)} ${line.unit} conservadas.`;
      }
      if (isReactivation && v.reuse_qty > line.quantity) {
        return `${line.name}: no se pueden reutilizar más unidades que las ${fmt(line.quantity)} pedidas.`;
      }
      return null;
    }
  });
  if (!isReactivation && ![...decisions.values()].some(v => v.return_qty + v.discard_qty > 0)) {
    throw new DomainError(400, 'INVALID_TREATMENT', 'Indicá al menos una cantidad a devolver o descartar.');
  }

  const products = await lockProducts(client, conservedLines.map(l => l.id_product));
  const summary = { refunded: [], discarded: [], kept: [] };
  const returnedProducts = [];
  for (const line of conservedLines) {
    const d = decisions.get(line.id_order_product);
    if (!d) continue;
    const product = products.get(line.id_product);
    if (d.return_qty > 0) {
      const idMovement = await changeBalance(client, product, d.return_qty, 'reintegro', {
        reason: `${label}: ${fmt(d.return_qty)} ${line.unit} conservadas vuelven al stock general.`,
        idOrder: order.id_order, userId
      });
      await recordEvent(client, { idOrder: order.id_order, line, type: 'devolucion', qty: d.return_qty, idMovement, opKey, userId,
        notes: 'Unidades conservadas devueltas al stock general.' });
      summary.refunded.push({ name: line.name, quantity: num(d.return_qty), unit: line.unit });
      returnedProducts.push(product);
    }
    if (d.discard_qty > 0) {
      await recordEvent(client, { idOrder: order.id_order, line, type: 'descarte', qty: d.discard_qty, opKey, userId,
        notes: 'Trabajo conservado que ya no sirve para la orden. No produce reintegro.' });
      summary.discarded.push({ name: line.name, quantity: num(d.discard_qty), unit: line.unit });
    }
    const keep = isReactivation ? d.reuse_qty : line.conserved - d.return_qty - d.discard_qty;
    if (isReactivation && keep > 0) {
      await recordEvent(client, { idOrder: order.id_order, line, type: 'conservacion', qty: keep, opKey, userId,
        notes: 'Confirmadas como útiles para retomar la orden; se aplican en el próximo ingreso a producción.' });
      summary.kept.push({ name: line.name, quantity: num(keep), unit: line.unit });
    }
    await saveLine(client, order.id_order, line, { demand: 0, backed: 0, pending: 0, conserved: keep });
  }
  summary.covered = [];
  for (const product of returnedProducts) {
    summary.covered.push(...await allocatePending(client, product, { userId, source: `un reintegro de ${order.order_number}`, opKey }));
  }
  return summary;
};

// ── Conciliación de órdenes anteriores a la corrección (solo administrador) ──

const reconcileOrder = async (client, order, { userId, entries, notes, opKey = null }) => {
  if (!order.stock_review_required) {
    throw new DomainError(409, 'ORDER_STOCK_NOT_IN_REVIEW', `La orden ${order.order_number} no tiene una conciliación pendiente.`);
  }
  const lines = await loadOrderLines(client, order.id_order);
  // Los renglones repetidos de datos anteriores se concilian uno por uno, conservando su detalle comercial
  const productIds = lines.map(l => l.id_product);
  const deliveredRes = await client.query(
    `SELECT (o.status = 'entregado' OR ${DELIVERED_IN_CYCLE_SQL}) AS delivered FROM orders o WHERE o.id_order = $1`,
    [order.id_order]
  );
  const deliveredInCycle = deliveredRes.rows[0].delivered === true;
  const isActive = PRODUCTION_STATUSES.includes(order.status);
  const field = isActive ? 'backed_qty' : 'conserved_qty';
  if (!Array.isArray(entries)) {
    throw new DomainError(400, 'INVALID_TREATMENT', 'Indicá la situación de cada renglón.');
  }
  const reflects = new Map();
  for (const entry of entries) {
    if (typeof entry?.balance_reflects !== 'boolean') {
      throw new DomainError(400, 'INVALID_TREATMENT', 'Indicá en cada renglón si el saldo ya refleja esas unidades.');
    }
    reflects.set(Number(entry.id_order_product), entry.balance_reflects);
  }
  const decisions = parseLineEntries(entries, lines, {
    fields: [field],
    requiredLines: lines,
    check: (line, v) => (v[field] > line.quantity
      ? `${line.name}: no puede superar las ${fmt(line.quantity)} ${line.unit} pedidas.`
      : null)
  });
  const products = await lockProducts(client, productIds);
  const userNotes = typeof notes === 'string' && notes.trim() ? ` Nota: ${notes.trim()}` : '';
  for (const line of lines) {
    const product = products.get(line.id_product);
    const value = decisions.get(line.id_order_product)[field];
    const affected = isActive ? line.quantity : value;
    let idMovement = null;
    if (!reflects.get(line.id_order_product) && affected > 0) {
      idMovement = await changeBalance(client, product, -affected, 'consumo', {
        reason: `Conciliación de ${order.order_number}: el saldo no reflejaba ${fmt(affected)} ${line.unit} afectadas a la orden.${userNotes}`,
        idOrder: order.id_order, userId
      });
    }
    if (isActive) {
      await saveLine(client, order.id_order, line, {
        demand: line.quantity, backed: value, pending: line.quantity - value, conserved: 0,
        delivered: deliveredInCycle ? value : 0
      });
    } else {
      await saveLine(client, order.id_order, line, { demand: 0, backed: 0, pending: 0, conserved: value });
    }
    const description = isActive
      ? `Conciliado: ${fmt(value)} respaldadas y ${fmt(line.quantity - value)} pendientes; saldo ${reflects.get(line.id_order_product) ? 'ya reflejaba' : 'ajustado por'} la afectación.`
      : `Conciliado: ${fmt(value)} conservadas; saldo ${reflects.get(line.id_order_product) ? 'ya reflejaba' : 'ajustado por'} esas unidades.`;
    await recordEvent(client, { idOrder: order.id_order, line, type: 'conciliacion', qty: value, idMovement, opKey, userId,
      notes: `${description}${userNotes}` });
  }
  await client.query(
    'UPDATE orders SET stock_review_required = FALSE, stock_review_note = NULL WHERE id_order = $1',
    [order.id_order]
  );
  const covered = [];
  for (const product of products.values()) {
    covered.push(...await allocatePending(client, product, { userId, source: 'unidades libres existentes', opKey }));
  }
  return { covered };
};

// ── Regularización desde Productos ──

const registerLoad = async (client, product, qty, { userId, reason }) => {
  const idMovement = await changeBalance(client, product, qty, 'carga', { reason, userId });
  const covered = await allocatePending(client, product, { userId, source: 'una carga de mercadería' });
  return { idMovement, covered };
};

// Conteo de unidades libres F (excluye las afectadas o conservadas en pedidos).
// Saldo objetivo = F - P (P = faltantes pendientes); luego F respalda hasta P.
const registerCount = async (client, product, countedFree, { userId, reason }) => {
  const pendingTotal = await pendingTotalFor(client, product.id_product);
  const target = countedFree - pendingTotal;
  const delta = target - product.balance;
  const finalReason = reason || (delta === 0 ? 'Conteo verificado sin diferencias.' : null);
  const idMovement = await changeBalance(client, product, delta, 'ajuste', { reason: finalReason, userId });
  const covered = await allocatePending(client, product, { userId, source: 'un conteo de unidades libres' });
  return { idMovement, covered, pendingTotal, target, delta };
};

// ── Bloqueo de entrega ──

const deliveryBlockers = async (client, order) => {
  const lines = await loadOrderLines(client, order.id_order);
  const blockers = [];
  for (const line of lines) {
    if (!line.has_state || line.demand !== line.quantity) {
      blockers.push({ ...publicLine(line), reason: 'sin_registro', message: `${line.name}: sin afectación de stock registrada.` });
    } else if (line.pending > 0) {
      blockers.push({ ...publicLine(line), reason: 'faltante', message: `${line.name}: faltan ${fmt(line.pending)} ${line.unit} sin cobertura.` });
    }
  }
  if (order.stock_review_required) {
    blockers.unshift({ reason: 'revision', message: 'Datos de inventario anteriores a la corrección pendientes de conciliación.' });
  }
  return blockers;
};

// Al pasar a Entregado, las unidades respaldadas quedan con el cliente hasta una devolución declarada
const markDelivered = (client, idOrder) => client.query(
  'UPDATE order_stock_lines SET delivered_qty = backed_qty, updated_at = CURRENT_TIMESTAMP WHERE id_order = $1 AND demand_qty > 0',
  [idOrder]
);

// ── Edición de una orden Pendiente ──

// Antes de reducir o quitar renglones, comprobar que no se pierdan unidades conservadas
const assertEditKeepsConserved = (lines, newItems) => {
  const productIds = lines.map(l => l.id_product);
  if (new Set(productIds).size !== productIds.length) {
    throw new DomainError(409, 'ORDER_LEGACY_DUPLICATED_LINES',
      'La orden conserva renglones repetidos de datos anteriores con precios históricos propios: no se edita para no alterarlos. Puede avanzar, cancelarse o conciliarse normalmente.');
  }
  const newQty = new Map(newItems.map(it => [it.id_product, it.quantityCents]));
  for (const line of lines) {
    if (line.conserved <= 0) continue;
    const qty = newQty.get(line.id_product);
    if (qty === undefined) {
      throw new DomainError(409, 'ORDER_EDIT_CONSERVED',
        `${line.name} tiene ${fmt(line.conserved)} ${line.unit} conservadas para esta orden. Liberalas (devolver o descartar) antes de quitar el renglón.`);
    }
    if (qty < line.conserved) {
      throw new DomainError(409, 'ORDER_EDIT_CONSERVED',
        `${line.name} tiene ${fmt(line.conserved)} ${line.unit} conservadas. La cantidad no puede ser menor; liberá primero el excedente.`);
    }
  }
};

module.exports = {
  PRODUCTION_STATUSES,
  NON_ACTIVE_STATUSES,
  beginStockTransaction,
  lockOrder,
  lockProducts,
  assertOrderVersion,
  bumpOrderVersion,
  parseOperationKey,
  findOperation,
  saveOperation,
  loadOrderLines,
  publicLine,
  enterProduction,
  exitProduction,
  applyConservedDecision,
  reconcileOrder,
  registerLoad,
  registerCount,
  deliveryBlockers,
  assertEditKeepsConserved,
  markDelivered,
  requestFingerprint,
  pendingTotalFor,
  fmt
};
