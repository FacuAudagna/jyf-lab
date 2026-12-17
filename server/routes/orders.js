const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');
const PDFDocument = require('pdfkit');
const { parseQtyInput, fromCents, toCents, centsToNumber } = require('../domain/qty');
const { DomainError, ConfirmationRequired, sendDomainError } = require('../domain/errors');
const stock = require('../domain/stock');
const orderSupplies = require('../domain/orderSupplies');

const ORDER_NUMBER_LOCK_KEY = 240001;

const STATUS_FLOW = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado'];
const { PRODUCTION_STATUSES, NON_ACTIVE_STATUSES } = stock;

const STATUS_LABELS = {
  pendiente: 'PENDIENTE',
  en_diseno: 'EN DISEÑO',
  en_produccion: 'EN PRODUCCIÓN',
  completado: 'COMPLETADO',
  entregado: 'ENTREGADO',
  cancelado: 'CANCELADO'
};

const statusLabel = (status) => STATUS_LABELS[status] || String(status).toUpperCase();

// Correlativo a partir del último N° emitido (ej: ORD-00104 -> ORD-00105).
// El advisory lock serializa las altas concurrentes hasta el COMMIT/ROLLBACK.
const generateOrderNumber = async (client) => {
  await client.query('SELECT pg_advisory_xact_lock($1)', [ORDER_NUMBER_LOCK_KEY]);
  const res = await client.query(`
    SELECT COALESCE(MAX(CAST(SUBSTRING(order_number FROM '^ORD-([0-9]+)$') AS INT)), 0) AS last_number
    FROM orders
  `);
  const nextNumber = res.rows[0].last_number + 1;
  return `ORD-${String(nextNumber).padStart(5, '0')}`;
};

// Validaciones comunes del alta y la edición. Devuelve { error } o { items } normalizados.
const isValidIsoDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).slice(0, 10));
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

const validateOrderPayload = ({ id_customer, delivery_date, items }) => {
  const idCustomer = parseInt(id_customer, 10);
  if (!idCustomer) return { error: 'La selección de un cliente es obligatoria.' };
  if (!delivery_date) return { error: 'La fecha estimada de entrega es obligatoria.' };
  if (!isValidIsoDate(delivery_date)) return { error: 'La fecha estimada de entrega no es válida.' };
  if (!items || !Array.isArray(items) || items.length === 0) {
    return { error: 'Debe agregar al menos un producto a la orden.' };
  }

  const normalized = [];
  const seen = new Set();
  for (const item of items) {
    const idProduct = parseInt(item?.id_product, 10);
    if (!idProduct) return { error: 'Cada renglón debe tener un producto seleccionado.' };
    let quantityCents;
    try {
      quantityCents = parseQtyInput(item.quantity, 'La cantidad solicitada', { allowZero: false });
    } catch (err) {
      return { error: err.message };
    }
    if (seen.has(idProduct)) {
      return { error: 'Hay productos repetidos en la orden. Unificá los renglones del mismo producto sumando sus cantidades.' };
    }
    seen.add(idProduct);
    normalized.push({ id_product: idProduct, quantityCents });
  }
  return { idCustomer, deliveryDate: String(delivery_date).slice(0, 10), items: normalized };
};

// Subtotal exacto: cantidad (2 decimales) x precio (2 decimales), redondeado a centavos
const subtotalCents = (qtyCents, priceCents) =>
  Number((BigInt(qtyCents) * BigInt(priceCents) + 50n) / 100n);

// La fecha de entrega se compara contra la fecha del taller (zona horaria fijada en el pool).
// Una fecha pasada no se rechaza: requiere que el usuario la confirme (confirm_past_date).
// Un cliente inactivo no puede asignarse a una orden nueva ni reemplazarse en una existente,
// pero sí puede conservarse al editar una orden pendiente previa.
const validateCustomerAndDate = async (client, idCustomer, deliveryDate, confirmPastDate, { allowInactiveCustomerId = null } = {}) => {
  const customer = await client.query('SELECT id_customer, name, is_active FROM customers WHERE id_customer = $1', [idCustomer]);
  if (customer.rows.length === 0) throw new DomainError(400, 'CUSTOMER_NOT_FOUND', 'El cliente seleccionado no existe.');
  const row = customer.rows[0];
  if (!row.is_active && Number(row.id_customer) !== Number(allowInactiveCustomerId)) {
    throw new DomainError(
      400,
      'CUSTOMER_INACTIVE',
      `El cliente "${row.name}" está inactivo y no puede asignarse a nuevas órdenes ni seleccionarse como cliente nuevo.`
    );
  }
  if (!deliveryDate || confirmPastDate) return;
  const dateCheck = await client.query('SELECT $1::date < CURRENT_DATE AS is_past', [deliveryDate]);
  if (dateCheck.rows[0].is_past) {
    throw new ConfirmationRequired(
      'PAST_DELIVERY_DATE',
      'La fecha estimada de entrega es anterior a hoy. ¿Querés guardar la orden igual?'
    );
  }
};

// Estados a los que puede volver la orden, del más antiguo al más reciente.
// Una cancelada puede reactivarse hasta el estado que tenía al cancelarse.
const getRevertTargets = async (client, order) => {
  if (order.status === 'cancelado') {
    const lastCancel = await client.query(`
      SELECT previous_status FROM order_status_history
      WHERE id_order = $1 AND new_status = 'cancelado'
      ORDER BY created_at DESC, id_history DESC
      LIMIT 1
    `, [order.id_order]);
    const before = lastCancel.rows[0]?.previous_status;
    const beforeIndex = STATUS_FLOW.indexOf(before);
    return STATUS_FLOW.slice(0, beforeIndex >= 0 ? beforeIndex + 1 : 1);
  }
  const index = STATUS_FLOW.indexOf(order.status);
  return index > 0 ? STATUS_FLOW.slice(0, index) : [];
};

const listText = (items) => items.map(it => `${stock.fmt(Math.round(it.quantity * 100))} ${it.unit} de ${it.name}`).join(', ');

// Texto del historial que resume el tratamiento de inventario
const describeTreatment = (summary = {}) => {
  const parts = [];
  if (summary.refunded?.length) parts.push(`Devueltas al stock: ${listText(summary.refunded)}`);
  if (summary.conserved?.length) parts.push(`Conservadas para la orden: ${listText(summary.conserved)}`);
  if (summary.kept?.length) parts.push(`Conservadas útiles para retomar: ${listText(summary.kept)}`);
  if (summary.discarded?.length) parts.push(`No utilizables: ${listText(summary.discarded)}`);
  if (summary.released?.length) parts.push(`Faltante liberado (sin unidades físicas): ${listText(summary.released)}`);
  return parts.length ? ` | ${parts.join('. ')}.` : '';
};

const insertHistory = (client, idOrder, previous, next, notes, userId) => client.query(`
  INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by)
  VALUES ($1, $2, $3, $4, $5)
`, [idOrder, previous, next, notes, userId]);

// Ejecuta una operación de stock con mutex, bloqueo de la orden, control de versión e idempotencia.
// handler(client, order, opKey) devuelve { status?, body }. La respuesta se guarda para reintentos.
const runOrderOperation = async (req, res, type, handler) => {
  const client = await pool.connect();
  try {
    const opKey = stock.parseOperationKey(req.body?.request_id);
    // La clave solo se reproduce para la misma orden, tipo, actor y contenido
    const scope = {
      scopeType: 'order',
      scopeId: Number(req.params.id),
      type,
      userId: req.user.id,
      fingerprint: stock.requestFingerprint(type, req.body)
    };
    await stock.beginStockTransaction(client);
    const replay = await stock.findOperation(client, opKey, scope);
    if (replay) {
      await client.query('ROLLBACK');
      return res.json({ ...replay, idempotent_replay: true });
    }
    const order = await stock.lockOrder(client, req.params.id);
    stock.assertOrderVersion(order, req.body?.expected_version);
    const { status = 200, body } = await handler(client, order, opKey);
    await stock.bumpOrderVersion(client, order.id_order);
    const fresh = await client.query('SELECT * FROM orders WHERE id_order = $1', [order.id_order]);
    const response = { ...body, order: fresh.rows[0] };
    await stock.saveOperation(client, opKey, { ...scope, response });
    await client.query('COMMIT');
    return res.status(status).json(response);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (sendDomainError(res, err)) return undefined;
    console.error(`Error en operación de orden (${type}):`, err);
    return res.status(500).json({ error: 'Error interno al actualizar la orden de trabajo.' });
  } finally {
    client.release();
  }
};

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id) || id.length > 9) {
    return res.status(404).json({ error: 'Orden no encontrada.' });
  }
  next();
});

// GET /api/orders - Listar órdenes con filtros
router.get('/', verifyToken, async (req, res) => {
  const { search, status, date_type, from, to } = req.query;

  let query = `
    SELECT o.id_order, o.order_number, o.creation_date, o.delivery_date,
           o.status, o.total_budgeted, o.observaciones, o.cancellation_reason,
           o.row_version, o.stock_review_required,
           COALESCE(st.pending_total, 0) AS stock_pending_total,
           COALESCE(st.conserved_total, 0) AS stock_conserved_total,
           COALESCE(sc.supplies_count, 0)::int AS supplies_consumptions_count,
           c.id_customer, c.name AS customer_name, c.last_name AS customer_last_name,
           c.email AS customer_email, c.phone AS customer_phone,
           u1.username AS creator_username
    FROM orders o
    LEFT JOIN customers c ON o.id_customer = c.id_customer
    LEFT JOIN users u1 ON o.created_by = u1.id_user
    LEFT JOIN (
      SELECT id_order, SUM(pending_qty) AS pending_total, SUM(conserved_qty) AS conserved_total
      FROM order_stock_lines GROUP BY id_order
    ) st ON st.id_order = o.id_order
    LEFT JOIN (
      SELECT id_order, COUNT(*)::int AS supplies_count
      FROM order_supplies GROUP BY id_order
    ) sc ON sc.id_order = o.id_order
    WHERE 1=1
  `;
  const values = [];

  if (typeof search === 'string' && search.trim() !== '') {
    values.push(`%${search.trim()}%`);
    query += ` AND (
      o.order_number ILIKE $${values.length} OR
      c.name ILIKE $${values.length} OR
      c.last_name ILIKE $${values.length} OR
      CONCAT(c.name, ' ', c.last_name) ILIKE $${values.length}
    )`;
  }

  if (typeof status === 'string' && status !== 'all' && status !== '') {
    values.push(status.toLowerCase());
    query += ` AND o.status = $${values.length}`;
  }

  const dateColumn = date_type === 'delivery' ? 'o.delivery_date' : 'o.creation_date';

  if (typeof from === 'string' && from.trim() !== '') {
    if (!isValidIsoDate(from.trim())) return res.status(400).json({ error: 'La fecha Desde no es válida.' });
    values.push(from.trim());
    query += ` AND ${dateColumn} >= $${values.length}::date`;
  }

  if (typeof to === 'string' && to.trim() !== '') {
    if (!isValidIsoDate(to.trim())) return res.status(400).json({ error: 'La fecha Hasta no es válida.' });
    values.push(to.trim());
    if (dateColumn === 'o.creation_date') {
      query += ` AND ${dateColumn} < ($${values.length}::date + INTERVAL '1 day')`;
    } else {
      query += ` AND ${dateColumn} <= $${values.length}::date`;
    }
  }

  query += ' ORDER BY o.id_order DESC';

  try {
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al listar órdenes:', err);
    res.status(500).json({ error: 'Error interno al consultar órdenes de trabajo.' });
  }
});

// GET /api/orders/:id - Ficha técnica completa de la orden, con su situación de inventario
router.get('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;

  try {
    const orderRes = await pool.query(`
      SELECT o.*,
             c.name AS customer_name, c.last_name AS customer_last_name,
             c.email AS customer_email, c.phone AS customer_phone,
             c.is_active AS customer_is_active,
             u1.username AS creator_username,
             u2.username AS modifier_username
      FROM orders o
      LEFT JOIN customers c ON o.id_customer = c.id_customer
      LEFT JOIN users u1 ON o.created_by = u1.id_user
      LEFT JOIN users u2 ON o.updated_by = u2.id_user
      WHERE o.id_order = $1
    `, [id]);

    if (orderRes.rows.length === 0) {
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }

    const order = orderRes.rows[0];

    // Detalle de productos con precios históricos y su afectación de stock vigente
    const itemsRes = await pool.query(`
      SELECT op.id_order_product, op.id_product, op.quantity,
             op.unit_price_applied, op.subtotal,
             p.name AS product_name, p.unit_of_measurement,
             (sl.id_order_product IS NOT NULL) AS has_stock_state,
             COALESCE(sl.demand_qty, 0) AS demand_qty,
             COALESCE(sl.backed_qty, 0) AS backed_qty,
             COALESCE(sl.pending_qty, 0) AS pending_qty,
             COALESCE(sl.conserved_qty, 0) AS conserved_qty,
             COALESCE(sl.delivered_qty, 0) AS delivered_qty
      FROM order_products op
      JOIN products p ON op.id_product = p.id_product
      LEFT JOIN order_stock_lines sl ON sl.id_order_product = op.id_order_product
      WHERE op.id_order = $1
      ORDER BY op.id_order_product ASC
    `, [id]);

    // Historial cronológico de transiciones y notas de taller
    const historyRes = await pool.query(`
      SELECT h.id_history, h.previous_status, h.new_status, h.notes, h.created_at,
             u.username AS author_name
      FROM order_status_history h
      LEFT JOIN users u ON h.created_by = u.id_user
      WHERE h.id_order = $1
      ORDER BY h.created_at ASC, h.id_history ASC
    `, [id]);

    // Auditoría de tratamientos de inventario de la orden
    const eventsRes = await pool.query(`
      SELECT e.id_event, e.event_type, e.quantity, e.notes, e.created_at, e.id_order_product,
             p.name AS product_name, p.unit_of_measurement, u.username AS author_name
      FROM order_stock_events e
      LEFT JOIN products p ON p.id_product = e.id_product
      LEFT JOIN users u ON u.id_user = e.created_by
      WHERE e.id_order = $1
      ORDER BY e.created_at ASC, e.id_event ASC
    `, [id]);

    // Consumo explícito de insumos de fabricación (HU15 B1).
    // Los costos internos se devuelven exclusivamente al administrador.
    const suppliesRes = await pool.query(`
      SELECT os.id_order_supply, os.id_supply, os.quantity, os.unit_cost_applied,
             os.created_at, os.notes,
             s.name AS supply_name, s.unit_of_measurement, s.is_active AS supply_is_active,
             u.username AS author_name
      FROM order_supplies os
      JOIN supplies s ON s.id_supply = os.id_supply
      LEFT JOIN users u ON u.id_user = os.created_by
      WHERE os.id_order = $1
      ORDER BY os.created_at ASC, os.id_order_supply ASC
    `, [id]);

    const isAdmin = req.user.role === 'admin';
    let suppliesCostTotalCents = 0;
    const suppliesConsumed = suppliesRes.rows.map((r) => {
      const base = {
        id_order_supply: r.id_order_supply,
        id_supply: r.id_supply,
        supply_name: r.supply_name,
        unit_of_measurement: r.unit_of_measurement || 'unid.',
        supply_is_active: r.supply_is_active,
        quantity: centsToNumber(toCents(r.quantity)),
        notes: r.notes || null,
        created_at: r.created_at,
        author_name: r.author_name || null
      };
      if (!isAdmin) return base;
      const unitCostCents = toCents(r.unit_cost_applied);
      const subCents = orderSupplies.lineCostCents(toCents(r.quantity), unitCostCents);
      suppliesCostTotalCents += subCents;
      return {
        ...base,
        unit_cost_applied: centsToNumber(unitCostCents),
        subtotal: centsToNumber(subCents)
      };
    });

    const blockers = order.status === 'completado' || order.status === 'entregado' || order.stock_review_required
      ? await stock.deliveryBlockers(pool, order)
      : [];

    const payload = {
      ...order,
      items: itemsRes.rows,
      supplies_consumed: suppliesConsumed,
      history: historyRes.rows,
      stock_events: eventsRes.rows,
      delivery_blockers: blockers,
      revert_targets: await getRevertTargets(pool, order)
    };
    if (isAdmin) {
      payload.supplies_cost_total = centsToNumber(suppliesCostTotalCents);
    }
    res.json(payload);
  } catch (err) {
    console.error('Error al obtener detalle de la orden:', err);
    res.status(500).json({ error: 'Error interno al consultar la ficha técnica.' });
  }
});

// GET /api/orders/:id/pdf - Generar y transmitir comprobante oficial de taller en PDF
router.get('/:id/pdf', verifyToken, async (req, res) => {
  const { id } = req.params;

  try {
    const orderRes = await pool.query(`
      SELECT o.*, 
             c.name AS customer_name, c.last_name AS customer_last_name, 
             c.email AS customer_email, c.phone AS customer_phone,
             u.username AS creator_username
      FROM orders o
      LEFT JOIN customers c ON o.id_customer = c.id_customer
      LEFT JOIN users u ON o.created_by = u.id_user
      WHERE o.id_order = $1
    `, [id]);

    if (orderRes.rows.length === 0) {
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }

    const order = orderRes.rows[0];

    const itemsRes = await pool.query(`
      SELECT op.quantity, op.unit_price_applied, op.subtotal,
             p.name AS product_name, p.unit_of_measurement
      FROM order_products op
      JOIN products p ON op.id_product = p.id_product
      WHERE op.id_order = $1
      ORDER BY op.id_order_product ASC
    `, [id]);

    const items = itemsRes.rows;

    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="comprobante-${order.order_number}.pdf"`);

    doc.pipe(res);

    // --- ENCABEZADO ---
    doc.rect(40, 40, doc.page.width - 80, 50).fill('#4A3D8E');
    doc.fillColor('#FFFFFF').fontSize(18).font('Helvetica-Bold')
       .text('JYF LAB – TALLER DE DISEÑO E IMPRESIÓN', 55, 52);
    doc.fontSize(10).font('Helvetica')
       .text('Comprobante Oficial de Orden de Trabajo', 55, 73);

    doc.moveDown(2.5);

    // --- DATOS DE LA ORDEN ---
    const startY = 105;
    doc.rect(40, startY, doc.page.width - 80, 85).stroke('#CBD5E1');

    doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold')
       .text(`N° de Orden: ${order.order_number}`, 55, startY + 12);
    doc.font('Helvetica')
       .text(`Estado: ${statusLabel(order.status)}`, 340, startY + 12);

    const clientFull = `${order.customer_name || ''} ${order.customer_last_name || ''}`.trim();
    doc.text(`Cliente: ${clientFull}`, 55, startY + 30);
    doc.text(`Teléfono: ${order.customer_phone || 'No registrado'}`, 340, startY + 30);

    // DD/MM/AAAA en el horario del taller; la entrega es DATE y pg la entrega como medianoche local
    const pad2 = (n) => String(n).padStart(2, '0');
    const fechaEmision = order.creation_date
      ? new Intl.DateTimeFormat('es-AR', { timeZone: pool.TIMEZONE, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(order.creation_date))
      : '-';
    const entrega = order.delivery_date ? new Date(order.delivery_date) : null;
    const fechaEntrega = entrega ? `${pad2(entrega.getDate())}/${pad2(entrega.getMonth() + 1)}/${entrega.getFullYear()}` : '-';

    doc.text(`Fecha Emisión: ${fechaEmision}`, 55, startY + 48);
    doc.text(`Fecha Entrega: ${fechaEntrega}`, 340, startY + 48);

    doc.text(`Email: ${order.customer_email || 'No registrado'}`, 55, startY + 66);
    doc.text(`Registrado por: ${order.creator_username || 'Sistema'}`, 340, startY + 66);

    // --- TABLA DE PRODUCTOS ---
    const tableTop = 205;
    doc.rect(40, tableTop, doc.page.width - 80, 22).fill('#F1F5F9');
    doc.fillColor('#334155').fontSize(9).font('Helvetica-Bold');
    doc.text('#', 50, tableTop + 6);
    doc.text('PRODUCTO', 75, tableTop + 6);
    doc.text('CANTIDAD', 280, tableTop + 6, { width: 60, align: 'right' });
    doc.text('UNIDAD', 350, tableTop + 6);
    doc.text('PRECIO UNIT. (HIST.)', 395, tableTop + 6, { width: 90, align: 'right' });
    doc.text('SUBTOTAL', 495, tableTop + 6, { width: 70, align: 'right' });

    let currentY = tableTop + 24;
    doc.font('Helvetica').fontSize(9).fillColor('#1E293B');

    items.forEach((item, index) => {
      const isAlt = index % 2 === 1;
      if (isAlt) {
        doc.rect(40, currentY - 2, doc.page.width - 80, 20).fill('#F8FAFC');
      }
      doc.fillColor('#1E293B');
      doc.text(String(index + 1), 50, currentY + 3);
      doc.text(item.product_name, 75, currentY + 3, { width: 200 });
      doc.text(Number(item.quantity).toFixed(2), 280, currentY + 3, { width: 60, align: 'right' });
      doc.text(item.unit_of_measurement || 'unid.', 350, currentY + 3);
      doc.text(`$ ${Number(item.unit_price_applied).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`, 395, currentY + 3, { width: 90, align: 'right' });
      doc.text(`$ ${Number(item.subtotal).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`, 495, currentY + 3, { width: 70, align: 'right' });

      currentY += 20;
    });

    // Línea divisoria
    doc.moveTo(40, currentY + 5).lineTo(doc.page.width - 40, currentY + 5).stroke('#CBD5E1');

    // --- TOTAL PRESUPUESTADO ---
    currentY += 15;
    doc.rect(doc.page.width - 240, currentY, 200, 30).fill('#EDE9FE');
    doc.fillColor('#4A3D8E').fontSize(11).font('Helvetica-Bold');
    doc.text('TOTAL PRESUPUESTADO:', doc.page.width - 230, currentY + 9);
    doc.text(`$ ${Number(order.total_budgeted).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`, doc.page.width - 150, currentY + 9, { width: 100, align: 'right' });

    // --- OBSERVACIONES ---
    if (order.observaciones) {
      currentY += 45;
      doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text('Observaciones generales:', 40, currentY);
      currentY += 14;
      doc.font('Helvetica').fontSize(9).fillColor('#475569')
         .text(order.observaciones, 40, currentY, { width: doc.page.width - 80 });
    }

    // Pie de página
    doc.fontSize(8).fillColor('#94A3B8')
       .text('JYF Lab Laboratorio Gráfico – Documento válido para seguimiento interno y control de taller.', 40, doc.page.height - 40, { align: 'center', width: doc.page.width - 80 });

    doc.end();
  } catch (err) {
    console.error('Error al generar PDF de la orden:', err);
    res.status(500).json({ error: 'Error interno al generar el comprobante PDF.' });
  }
});

// POST /api/orders - Alta de orden (Maestro-Detalle transaccional)
router.post('/', verifyToken, async (req, res) => {
  const { observaciones } = req.body;
  const userId = req.user.id;

  const payload = validateOrderPayload(req.body);
  if (payload.error) {
    return res.status(400).json({ error: payload.error });
  }
  const { idCustomer, deliveryDate, items } = payload;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await validateCustomerAndDate(client, idCustomer, deliveryDate, req.body.confirm_past_date === true);

    // 1. Obtener los productos involucrados para congelar su precio unitario vigente
    const productIds = items.map(it => it.id_product);
    const prodRes = await client.query(
      'SELECT id_product, name, price, is_active FROM products WHERE id_product = ANY($1)',
      [productIds]
    );

    const prodMap = new Map();
    prodRes.rows.forEach(p => prodMap.set(p.id_product, p));

    for (const item of items) {
      const prod = prodMap.get(item.id_product);
      if (!prod) {
        throw new DomainError(400, 'PRODUCT_NOT_FOUND', `El producto con ID ${item.id_product} no existe.`);
      }
      if (!prod.is_active) {
        throw new DomainError(400, 'PRODUCT_INACTIVE', `El producto "${prod.name}" no está activo para nuevos pedidos.`);
      }
    }

    // 2. Calcular subtotales y total general en centavos exactos
    let totalCents = 0;
    const processedItems = items.map(item => {
      const priceCents = toCents(prodMap.get(item.id_product).price);
      const sub = subtotalCents(item.quantityCents, priceCents);
      totalCents += sub;
      return {
        id_product: item.id_product,
        quantity: fromCents(item.quantityCents),
        unit_price_applied: fromCents(priceCents),
        subtotal: fromCents(sub)
      };
    });

    // 3. Generar N° de orden correlativo (ORD-XXXXX)
    const orderNumber = await generateOrderNumber(client);

    // 4. Insertar cabecera de la orden
    const orderInsert = await client.query(`
      INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted, observaciones, created_by, updated_by)
      VALUES ($1, $2, $3, 'pendiente', $4, $5, $6, $6)
      RETURNING *;
    `, [orderNumber, idCustomer, deliveryDate, fromCents(totalCents), observaciones ? String(observaciones).trim() : null, userId]);

    const newOrder = orderInsert.rows[0];

    // 5. Insertar renglones en order_products
    for (const pItem of processedItems) {
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES ($1, $2, $3, $4, $5);
      `, [newOrder.id_order, pItem.id_product, pItem.quantity, pItem.unit_price_applied, pItem.subtotal]);
    }

    // 6. Registrar hito inicial en historial de estados
    await insertHistory(client, newOrder.id_order, null, 'pendiente', 'Orden de trabajo registrada formalmente en taller.', userId);

    await client.query('COMMIT');
    res.status(201).json({
      message: `Orden ${newOrder.order_number} registrada exitosamente.`,
      order: newOrder
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (sendDomainError(res, err)) return;
    console.error('Error al registrar orden:', err);
    res.status(500).json({ error: 'Error al procesar el alta del pedido.' });
  } finally {
    client.release();
  }
});

// PUT /api/orders/:id - Modificar orden (Solo permitido en estado 'pendiente').
// Conserva los identificadores de los renglones existentes para no perder su vínculo con
// unidades conservadas; no permite reducir un renglón por debajo de lo conservado.
router.put('/:id', verifyToken, async (req, res) => {
  const { observaciones } = req.body;
  const userId = req.user.id;

  const payload = validateOrderPayload(req.body);
  if (payload.error) {
    return res.status(400).json({ error: payload.error });
  }
  const { idCustomer, deliveryDate, items } = payload;

  return runOrderOperation(req, res, 'edicion', async (client, currentOrder) => {
    if (currentOrder.status !== 'pendiente') {
      throw new DomainError(400, 'ORDER_NOT_EDITABLE', 'Solo se pueden modificar los datos de una orden mientras esté en estado Pendiente.');
    }

    // Una orden atrasada puede editarse sin reprogramarla; solo se advierte la fecha pasada si cambia.
    const sameDate = await client.query('SELECT $1::date = $2::date AS same', [deliveryDate, currentOrder.delivery_date]);
    await validateCustomerAndDate(
      client,
      idCustomer,
      sameDate.rows[0].same ? null : deliveryDate,
      req.body.confirm_past_date === true,
      { allowInactiveCustomerId: currentOrder.id_customer }
    );

    const lines = await stock.loadOrderLines(client, currentOrder.id_order);
    stock.assertEditKeepsConserved(lines, items);

    // Los productos que ya estaban en la orden conservan su precio congelado del alta
    const previousItems = await client.query(
      'SELECT id_order_product, id_product, unit_price_applied FROM order_products WHERE id_order = $1',
      [currentOrder.id_order]
    );
    const previousByProduct = new Map(previousItems.rows.map(r => [r.id_product, r]));

    const prodRes = await client.query(
      'SELECT id_product, name, price, is_active FROM products WHERE id_product = ANY($1)',
      [items.map(it => it.id_product)]
    );
    const prodMap = new Map(prodRes.rows.map(p => [p.id_product, p]));

    let totalCents = 0;
    const processedItems = items.map(item => {
      const prod = prodMap.get(item.id_product);
      if (!prod) throw new DomainError(400, 'PRODUCT_NOT_FOUND', `El producto con ID ${item.id_product} no existe.`);
      const previous = previousByProduct.get(item.id_product);
      if (!previous && !prod.is_active) {
        throw new DomainError(400, 'PRODUCT_INACTIVE', `El producto "${prod.name}" no está activo para nuevos pedidos.`);
      }
      const priceCents = toCents(previous ? previous.unit_price_applied : prod.price);
      const sub = subtotalCents(item.quantityCents, priceCents);
      totalCents += sub;
      return { ...item, previous, priceCents, sub };
    });

    const updated = await client.query(`
      UPDATE orders
      SET id_customer = $1, delivery_date = $2, observaciones = $3, total_budgeted = $4,
          updated_by = $5, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $6
      RETURNING *;
    `, [idCustomer, deliveryDate, observaciones ? String(observaciones).trim() : null, fromCents(totalCents), userId, currentOrder.id_order]);

    // Actualizar renglones existentes, agregar los nuevos y quitar los eliminados
    const keptProducts = new Set(processedItems.map(it => it.id_product));
    for (const prev of previousItems.rows) {
      if (keptProducts.has(prev.id_product)) continue;
      // Solo llega acá si no tiene unidades conservadas (assertEditKeepsConserved)
      await client.query(`
        DELETE FROM order_stock_lines
        WHERE id_order_product = $1 AND demand_qty = 0 AND conserved_qty = 0
      `, [prev.id_order_product]);
      await client.query('DELETE FROM order_products WHERE id_order_product = $1', [prev.id_order_product]);
    }
    for (const it of processedItems) {
      if (it.previous) {
        await client.query(
          'UPDATE order_products SET quantity = $1, subtotal = $2 WHERE id_order_product = $3',
          [fromCents(it.quantityCents), fromCents(it.sub), it.previous.id_order_product]
        );
      } else {
        await client.query(`
          INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
          VALUES ($1, $2, $3, $4, $5);
        `, [currentOrder.id_order, it.id_product, fromCents(it.quantityCents), fromCents(it.priceCents), fromCents(it.sub)]);
      }
    }

    await insertHistory(client, currentOrder.id_order, 'pendiente', 'pendiente', 'Datos del pedido modificados por el operador.', userId);

    return { body: { message: `Orden ${updated.rows[0].order_number} modificada correctamente.` } };
  });
});

// PATCH /api/orders/:id/status - Avance secuencial (HU22), afectación al entrar en producción (HU23)
// y bloqueo de entrega con faltantes o conciliación pendiente.
router.patch('/:id/status', verifyToken, async (req, res) => {
  const { next_status, notes } = req.body;
  const userId = req.user.id;

  if (!next_status || typeof next_status !== 'string') {
    return res.status(400).json({ error: 'El nuevo estado es requerido.' });
  }
  const normalizedNext = next_status.toLowerCase().trim();
  const validTransitions = {
    pendiente: ['en_diseno'],
    en_diseno: ['en_produccion'],
    en_produccion: ['completado'],
    completado: ['entregado']
  };

  return runOrderOperation(req, res, 'avance', async (client, order) => {
    const currentStatus = order.status;
    if (currentStatus === 'entregado' || currentStatus === 'cancelado') {
      throw new DomainError(400, 'ORDER_TERMINAL',
        `La orden se encuentra en estado terminal "${statusLabel(currentStatus)}" y no admite modificaciones posteriores.`);
    }
    if (!(validTransitions[currentStatus] || []).includes(normalizedNext)) {
      throw new DomainError(400, 'INVALID_TRANSITION',
        `Transición no permitida: no se puede avanzar de "${statusLabel(currentStatus)}" a "${statusLabel(normalizedNext)}".`);
    }

    let result = { criticalWarnings: [], shortItems: [], reused: [] };
    if (normalizedNext === 'en_produccion') {
      result = await stock.enterProduction(client, order, {
        userId,
        allowNegative: req.body.allow_negative_stock === true,
        reason: `Pase a producción de la orden ${order.order_number}.`
      });
    }

    if (normalizedNext === 'entregado') {
      const blockers = await stock.deliveryBlockers(client, order);
      if (blockers.length > 0) {
        throw new DomainError(409, 'ORDER_STOCK_UNRESOLVED',
          `La orden ${order.order_number} no puede entregarse: tiene faltantes de stock sin resolver o una conciliación pendiente.`,
          { lines: blockers });
      }
      // Las unidades respaldadas quedan con el cliente hasta que se declare su regreso al taller
      await stock.markDelivered(client, order.id_order);
    }

    await client.query(`
      UPDATE orders SET status = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id_order = $3
    `, [normalizedNext, userId, order.id_order]);

    let historyNote = typeof notes === 'string' && notes.trim() ? notes.trim() : `Avanzado a ${statusLabel(normalizedNext)}`;
    if (result.reused.length > 0) {
      historyNote += ` | Reutiliza unidades conservadas: ${result.reused.map(it => `${stock.fmt(Math.round(it.reused * 100))} ${it.unit} de ${it.name}`).join(', ')}.`;
    }
    if (result.shortItems.length > 0) {
      const shortList = result.shortItems.map(it => `${it.name} (faltan ${stock.fmt(Math.round(it.missing * 100))} ${it.unit})`).join(', ');
      historyNote += ` | Avanzado con faltante de stock confirmado: ${shortList}.`;
    }
    await insertHistory(client, order.id_order, currentStatus, normalizedNext, historyNote, userId);

    return {
      body: {
        message: `Orden ${order.order_number} avanzada a ${statusLabel(normalizedNext)} exitosamente.`,
        critical_warnings: result.criticalWarnings,
        short_items: result.shortItems,
        reused_items: result.reused
      }
    };
  });
});

// POST /api/orders/:id/cancel - Cancelar con motivo recomendado (HU24).
// Desde producción exige el tratamiento por renglón de las unidades respaldadas:
// treatment: [{ id_order_product, return_qty, conserve_qty, discard_qty }]. El faltante se libera aparte.
router.post('/:id/cancel', verifyToken, async (req, res) => {
  const reason = typeof req.body.cancellation_reason === 'string' ? req.body.cancellation_reason.trim() : '';
  const userId = req.user.id;

  return runOrderOperation(req, res, 'cancelacion', async (client, order) => {
    const currentStatus = order.status;
    if (currentStatus === 'entregado') {
      throw new DomainError(400, 'ORDER_DELIVERED',
        'No se permite cancelar órdenes de trabajo que ya se encuentren en estado ENTREGADO.');
    }
    if (currentStatus === 'cancelado') {
      throw new DomainError(400, 'ORDER_ALREADY_CANCELLED', 'La orden ya se encuentra cancelada.');
    }

    let summary = {};
    if (PRODUCTION_STATUSES.includes(currentStatus)) {
      summary = await stock.exitProduction(client, order, {
        userId,
        treatment: req.body.treatment,
        workshopConfirmed: req.body.workshop_control_confirmed === true,
        label: `Cancelación de la orden ${order.order_number}`
      });
    }

    await client.query(`
      UPDATE orders
      SET status = 'cancelado', cancellation_reason = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $3
    `, [reason || null, userId, order.id_order]);

    const note = (reason ? `Motivo: ${reason}` : 'Cancelada sin motivo informado.') + describeTreatment(summary);
    await insertHistory(client, order.id_order, currentStatus, 'cancelado', note, userId);

    return {
      body: {
        message: `Orden ${order.order_number} cancelada exitosamente.`,
        refunded_items: summary.refunded || [],
        released_items: summary.released || [],
        conserved_items: summary.conserved || [],
        discarded_items: summary.discarded || [],
        covered_orders: summary.covered || []
      }
    };
  });
});

// POST /api/orders/:id/revert - Volver a un estado anterior o reactivar una cancelada.
// Body: { target_status, reason, allow_negative_stock, treatment, workshop_control_confirmed,
//         conserved_decisions: [{ id_order_product, reuse_qty, return_qty, discard_qty }] }.
router.post('/:id/revert', verifyToken, async (req, res) => {
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  const requestedTarget = typeof req.body.target_status === 'string' ? req.body.target_status.toLowerCase().trim() : '';
  const userId = req.user.id;

  return runOrderOperation(req, res, 'retroceso', async (client, order) => {
    const currentStatus = order.status;
    const targets = await getRevertTargets(client, order);
    if (targets.length === 0) {
      throw new DomainError(400, 'REVERT_NOT_ALLOWED',
        `La orden en estado "${statusLabel(currentStatus)}" no puede volver a un estado anterior.`);
    }
    const targetStatus = requestedTarget || targets[targets.length - 1];
    if (!targets.includes(targetStatus)) {
      throw new DomainError(400, 'REVERT_NOT_ALLOWED',
        `La orden en estado "${statusLabel(currentStatus)}" no puede pasar a "${statusLabel(targetStatus)}".`);
    }

    const isReactivation = currentStatus === 'cancelado';
    const wasActive = PRODUCTION_STATUSES.includes(currentStatus);
    const willBeActive = PRODUCTION_STATUSES.includes(targetStatus);
    const actionText = isReactivation ? 'Reactivación' : 'Retroceso';
    const label = `${actionText} de la orden ${order.order_number} a ${statusLabel(targetStatus)}`;

    let summary = {};
    let production = { criticalWarnings: [], shortItems: [], reused: [] };
    if (isReactivation) {
      if (order.stock_review_required) {
        throw new DomainError(409, 'ORDER_STOCK_REVIEW_PENDING',
          `La orden ${order.order_number} tiene datos de inventario pendientes de conciliación. Un administrador debe conciliarla antes de reactivarla.`);
      }
      const lines = await stock.loadOrderLines(client, order.id_order);
      if (lines.some(l => l.conserved > 0) || (Array.isArray(req.body.conserved_decisions) && req.body.conserved_decisions.length > 0)) {
        summary = await stock.applyConservedDecision(client, order, {
          userId, entries: req.body.conserved_decisions, mode: 'reactivation', label
        });
      }
      if (willBeActive) {
        production = await stock.enterProduction(client, order, {
          userId, allowNegative: req.body.allow_negative_stock === true, reason: `${label}.`
        });
      }
    } else if (wasActive && !willBeActive) {
      summary = await stock.exitProduction(client, order, {
        userId,
        treatment: req.body.treatment,
        workshopConfirmed: req.body.workshop_control_confirmed === true,
        label
      });
    }

    await client.query(`
      UPDATE orders
      SET status = $1, cancellation_reason = NULL, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $3
    `, [targetStatus, userId, order.id_order]);

    let historyNote = reason ? `${actionText}: ${reason}` : `${actionText} a ${statusLabel(targetStatus)} sin motivo informado.`;
    historyNote += describeTreatment(summary);
    if (production.reused.length > 0) {
      historyNote += ` | Reutiliza unidades conservadas: ${production.reused.map(it => `${stock.fmt(Math.round(it.reused * 100))} ${it.unit} de ${it.name}`).join(', ')}.`;
    }
    if (production.shortItems.length > 0) {
      const shortList = production.shortItems.map(it => `${it.name} (faltan ${stock.fmt(Math.round(it.missing * 100))} ${it.unit})`).join(', ');
      historyNote += ` | Confirmado con faltante de stock: ${shortList}.`;
    }
    await insertHistory(client, order.id_order, currentStatus, targetStatus, historyNote, userId);

    return {
      body: {
        message: isReactivation
          ? `Orden ${order.order_number} reactivada en ${statusLabel(targetStatus)}.`
          : `Orden ${order.order_number} volvió a ${statusLabel(targetStatus)}.`,
        refunded_items: summary.refunded || [],
        released_items: summary.released || [],
        conserved_items: summary.conserved || summary.kept || [],
        discarded_items: summary.discarded || [],
        covered_orders: summary.covered || [],
        critical_warnings: production.criticalWarnings,
        short_items: production.shortItems,
        reused_items: production.reused
      }
    };
  });
});

// POST /api/orders/:id/conserved-release - Devolver o descartar unidades conservadas de una orden
// que no está en producción. Body: { lines: [{ id_order_product, return_qty, discard_qty }] }.
router.post('/:id/conserved-release', verifyToken, async (req, res) => {
  const userId = req.user.id;
  return runOrderOperation(req, res, 'liberacion_conservadas', async (client, order) => {
    if (!NON_ACTIVE_STATUSES.includes(order.status)) {
      throw new DomainError(409, 'ORDER_IN_PRODUCTION',
        'Las unidades conservadas se liberan solo mientras la orden no está en producción. Si está en producción ya forman parte de su afectación.');
    }
    if (order.stock_review_required) {
      throw new DomainError(409, 'ORDER_STOCK_REVIEW_PENDING', 'La orden tiene una conciliación de inventario pendiente.');
    }
    const label = `Liberación de unidades conservadas de ${order.order_number}`;
    const summary = await stock.applyConservedDecision(client, order, { userId, entries: req.body.lines, mode: 'release', label });
    const reason = typeof req.body.reason === 'string' && req.body.reason.trim() ? ` Motivo: ${req.body.reason.trim()}` : '';
    await insertHistory(client, order.id_order, order.status, order.status, `${label}.${reason}${describeTreatment(summary)}`, userId);
    return {
      body: {
        message: `Se registró la liberación de unidades conservadas de ${order.order_number}.`,
        refunded_items: summary.refunded,
        discarded_items: summary.discarded,
        covered_orders: summary.covered
      }
    };
  });
});

// POST /api/orders/:id/stock-reconciliation - Conciliación de órdenes anteriores a la corrección (solo Admin).
// Body: { lines: [{ id_order_product, backed_qty | conserved_qty, balance_reflects }], notes }.
router.post('/:id/stock-reconciliation', verifyToken, requireAdmin, async (req, res) => {
  const userId = req.user.id;
  return runOrderOperation(req, res, 'conciliacion', async (client, order) => {
    const result = await stock.reconcileOrder(client, order, { userId, entries: req.body.lines, notes: req.body.notes });
    const notes = typeof req.body.notes === 'string' && req.body.notes.trim() ? ` Nota: ${req.body.notes.trim()}` : '';
    await insertHistory(client, order.id_order, order.status, order.status,
      `Conciliación de inventario registrada por administrador.${notes}`, userId);
    return {
      body: {
        message: `Conciliación de inventario de ${order.order_number} registrada.`,
        covered_orders: result.covered
      }
    };
  });
});

// POST /api/orders/:id/supplies-consumption - Registro explícito de insumos utilizados en fabricación (HU15 B1, solo Admin).
// Body: { items: [{ id_supply, quantity }], notes, expected_version, request_id }.
router.post('/:id/supplies-consumption', verifyToken, requireAdmin, async (req, res) => {
  const userId = req.user.id;
  return runOrderOperation(req, res, 'consumo_insumos', async (client, order, opKey) => {
    const result = await orderSupplies.registerOrderSuppliesConsumption(client, order, {
      userId,
      items: req.body.items,
      notes: req.body.notes,
      opKey
    });

    // Trazabilidad en historial sin exponer costos internos al operador
    const summaryList = result.consumedItems
      .map(it => `${stock.fmt(toCents(it.quantity))} ${it.unit} de ${it.name}`)
      .join(', ');
    const noteSuffix = result.notes ? ` Nota: ${result.notes}` : '';
    await insertHistory(
      client,
      order.id_order,
      order.status,
      order.status,
      `Consumo de insumos registrado por administrador: ${summaryList}.${noteSuffix}`,
      userId
    );

    return {
      status: 201,
      body: {
        message: `Consumo de insumos registrado para ${order.order_number}.`,
        consumed_items: result.consumedItems,
        total_cost: result.totalCost,
        critical_supplies: result.criticalSupplies
      }
    };
  });
});

module.exports = router;
