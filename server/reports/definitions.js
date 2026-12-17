// Definición única de los cinco listados/informes del Sprint 5 (HU25 a HU29).
// La misma normalización, consulta y resumen se usan para la pantalla (JSON paginado) y para el PDF
// (HU30, conjunto completo). Los cálculos monetarios y de cantidades se hacen en PostgreSQL (NUMERIC).

const {
  FilterError, ORDER_STATUSES, parsePeriod, parseEnum, parseIdFilter, parseText, likePattern
} = require('./filters');
const { formatMoney, formatQty, formatDate, formatDateTime } = require('./format');
const {
  HAS_STOCK_SHORTAGE_SQL,
  HAS_UNREGISTERED_STOCK_SQL,
  IS_DELIVERY_BLOCKED_SQL,
  IS_DELIVERABLE_READY_SQL
} = require('../db/deliverySql');

const STATUS_NAMES = {
  pendiente: 'Pendiente',
  en_diseno: 'En Diseño',
  en_produccion: 'En Producción',
  completado: 'Completado',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
};
const statusName = (s) => STATUS_NAMES[s] || s;

const MOVEMENT_TYPES = ['alta', 'carga', 'ajuste', 'consumo', 'reintegro', 'liberacion', 'cobertura'];
const MOVEMENT_NAMES = {
  alta: 'Stock inicial',
  carga: 'Carga',
  ajuste: 'Ajuste por conteo',
  consumo: 'Afectación a pedido',
  reintegro: 'Reintegro real',
  liberacion: 'Liberación de compromiso',
  cobertura: 'Cobertura de faltante'
};

const SITUATIONS = { all: 'Todos', overdue: 'Atrasados', due_today: 'Vencen hoy', ready: 'Listos para entregar' };
const CLASSIFICATIONS = { faltante: 'Faltante', agotado: 'Agotado', critico: 'Crítico' };

const DATETIME_SQL = (col) => `to_char(${col}, 'YYYY-MM-DD"T"HH24:MI:SS')`;
const DATE_SQL = (col) => `to_char(${col}, 'YYYY-MM-DD')`;

// Resuelve el nombre de un registro filtrado y rechaza identificadores inexistentes
const lookupName = async (client, { table, idColumn, nameSql, id, field, label }) => {
  if (id === 'all') return 'Todos';
  const res = await client.query(`SELECT ${nameSql} AS name FROM ${table} WHERE ${idColumn} = $1`, [id]);
  if (res.rows.length === 0) throw new FilterError(field, `${label} indicado no existe.`);
  return res.rows[0].name;
};

const periodLabel = (f, prefix) => ({ label: prefix, value: `${formatDate(f.from)} al ${formatDate(f.to)} (inclusive)` });

// ─────────────────────────── HU25 - Seguimiento de pedidos ───────────────────────────
const ordersReport = {
  key: 'orders',
  slug: 'seguimiento-pedidos',
  title: 'Listado de seguimiento de pedidos',
  hu: 'HU25',
  adminOnly: false,
  itemLabel: 'pedidos',
  emptyMessage: 'Sin pedidos para los filtros seleccionados.',
  normalize(query) {
    return {
      ...parsePeriod(query),
      date_type: parseEnum(query, 'date_type', ['creation', 'delivery'], 'creation'),
      customer: parseIdFilter(query, 'customer'),
      status: parseEnum(query, 'status', ['all', ...ORDER_STATUSES], 'all'),
      situation: parseEnum(query, 'situation', Object.keys(SITUATIONS), 'all')
    };
  },
  async labels(client, f) {
    const customer = await lookupName(client, {
      table: 'customers', idColumn: 'id_customer', id: f.customer, field: 'customer', label: 'El cliente',
      nameSql: "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', name, last_name)), ''), 'Cliente sin nombre')"
    });
    return [
      periodLabel(f, f.date_type === 'delivery' ? 'Fecha de entrega' : 'Fecha de registro'),
      { label: 'Cliente', value: customer },
      { label: 'Estado', value: f.status === 'all' ? 'Todos' : statusName(f.status) },
      { label: 'Situación', value: SITUATIONS[f.situation] }
    ];
  },
  base(f) {
    const params = [f.from, f.to];
    const where = [f.date_type === 'delivery'
      ? 'o.delivery_date BETWEEN $1::date AND $2::date'
      : "o.creation_date >= $1::date AND o.creation_date < ($2::date + INTERVAL '1 day')"];
    if (f.customer !== 'all') { params.push(f.customer); where.push(`o.id_customer = $${params.length}`); }
    if (f.status !== 'all') { params.push(f.status); where.push(`o.status = $${params.length}`); }
    const situation = { all: 'TRUE', overdue: 'is_overdue', due_today: 'is_due_today', ready: 'is_ready' }[f.situation];
    const sql = `
      WITH base AS (
        SELECT o.id_order, o.order_number, o.status, o.creation_date, o.delivery_date, o.stock_review_required,
               COALESCE(NULLIF(TRIM(CONCAT_WS(' ', c.name, c.last_name)), ''), 'Cliente no registrado') AS customer_name,
               (o.status IN ('pendiente', 'en_diseno', 'en_produccion') AND o.delivery_date < CURRENT_DATE) AS is_overdue,
               (o.status IN ('pendiente', 'en_diseno', 'en_produccion', 'completado') AND o.delivery_date = CURRENT_DATE) AS is_due_today,
               ${IS_DELIVERABLE_READY_SQL} AS is_ready,
               (${IS_DELIVERABLE_READY_SQL} AND o.delivery_date < CURRENT_DATE) AS is_pickup_overdue,
               ${IS_DELIVERY_BLOCKED_SQL} AS is_delivery_blocked,
               (CURRENT_DATE - o.delivery_date) AS days_late,
               ${HAS_STOCK_SHORTAGE_SQL} AS has_stock_shortage,
               ${HAS_UNREGISTERED_STOCK_SQL} AS has_unregistered_stock
        FROM orders o
        LEFT JOIN customers c ON c.id_customer = o.id_customer
        WHERE ${where.join(' AND ')}
      ), filtered AS (SELECT * FROM base WHERE ${situation})`;
    return { sql, params };
  },
  summarySql: `SELECT COUNT(*)::int AS total,
                      COUNT(*) FILTER (WHERE is_overdue)::int AS overdue,
                      COUNT(*) FILTER (WHERE is_due_today)::int AS due_today,
                      COUNT(*) FILTER (WHERE is_ready)::int AS ready,
                      COUNT(*) FILTER (WHERE is_delivery_blocked)::int AS blocked_ready
               FROM filtered`,
  rowsSql: `SELECT id_order, order_number, status, customer_name, stock_review_required,
                   has_stock_shortage, has_unregistered_stock, is_delivery_blocked,
                   ${DATETIME_SQL('creation_date')} AS creation_date, ${DATE_SQL('delivery_date')} AS delivery_date,
                   is_overdue, is_due_today, is_ready, is_pickup_overdue, days_late
            FROM filtered ORDER BY delivery_date ASC, id_order ASC`,
  summaryLabels: (s) => [
    { label: 'Pedidos', value: String(s.total) },
    { label: 'Atrasados', value: String(s.overdue) },
    { label: 'Vencen hoy', value: String(s.due_today) },
    { label: 'Listos para entregar', value: String(s.ready) },
    ...(s.blocked_ready > 0 ? [{ label: 'Completados bloqueados', value: String(s.blocked_ready) }] : [])
  ],
  notes: [
    'Las categorías atrasados, vencen hoy y listos pueden superponerse: no son sumandos del total.',
    'Atrasado: Pendiente, En Diseño o En Producción con entrega anterior a hoy. Un Completado listo con fecha pasada es un retiro vencido, no un atraso de producción.',
    'Listos para entregar incluye solo pedidos Completados habilitados por el servidor (sin faltantes, conciliación pendiente ni renglones sin afectación registrada). Los bloqueados siguen visibles en el listado general con su motivo.',
    'Estados vigentes al generar la consulta; no se reconstruye el estado histórico.'
  ],
  pdfColumns: [
    { header: 'N.º de orden', width: 1.1 },
    { header: 'Cliente', width: 2.4 },
    { header: 'Registro', width: 1.1 },
    { header: 'Entrega', width: 1.1 },
    { header: 'Estado', width: 1.2 },
    { header: 'Situación', width: 2.6 }
  ],
  pdfRow: (r) => [r.order_number, r.customer_name, formatDate(r.creation_date), formatDate(r.delivery_date), statusName(r.status), situationText(r)]
};

const situationText = (r) => {
  const parts = [];
  if (r.is_overdue) parts.push(`Atrasado ${r.days_late} ${r.days_late === 1 ? 'día' : 'días'}`);
  if (r.is_due_today) parts.push('Vence hoy');
  if (r.is_ready) parts.push(r.is_pickup_overdue ? `Listo para entregar (retiro vencido ${r.days_late} ${r.days_late === 1 ? 'día' : 'días'})` : 'Listo para entregar');
  if (r.is_delivery_blocked) parts.push('Entrega bloqueada');
  if (r.has_stock_shortage) parts.push('Faltante de stock');
  if (r.stock_review_required) parts.push('Conciliación de inventario pendiente');
  if (r.has_unregistered_stock && !r.stock_review_required) parts.push('Sin afectación de stock registrada');
  return parts.length ? parts.join(' · ') : 'Sin alertas';
};

// ─────────────────────────── HU26 - Stock crítico ───────────────────────────
const criticalStockReport = {
  key: 'critical-stock',
  slug: 'stock-critico',
  title: 'Listado consolidado de stock crítico',
  hu: 'HU26',
  adminOnly: false,
  itemLabel: 'ítems',
  emptyMessage: 'No hay ítems en stock crítico para los filtros seleccionados.',
  normalize(query) {
    return {
      type: parseEnum(query, 'type', ['all', 'product', 'supply'], 'all'),
      name: parseText(query, 'name')
    };
  },
  async labels(client, f) {
    return [
      { label: 'Alcance', value: 'Existencias actuales al generar (sin período)' },
      { label: 'Tipo', value: { all: 'Productos e insumos', product: 'Productos', supply: 'Insumos' }[f.type] },
      { label: 'Nombre', value: f.name ? `contiene "${f.name}"` : 'Todos' }
    ];
  },
  base(f) {
    const params = [];
    const where = [];
    if (f.type !== 'all') { params.push(f.type); where.push(`item_type = $${params.length}`); }
    if (f.name) { params.push(likePattern(f.name)); where.push(`name ILIKE $${params.length} ESCAPE '\\'`); }
    const sql = `
      WITH items AS (
        SELECT 'product'::text AS item_type, p.id_product AS id, p.name,
               COALESCE(NULLIF(p.unit_of_measurement, ''), 'unid.') AS unit,
               p.current_stock, p.minimum_stock,
               COALESCE((SELECT SUM(sl.pending_qty) FROM order_stock_lines sl WHERE sl.id_product = p.id_product), 0) AS pending_commitments
        FROM products p
        WHERE p.is_active = TRUE AND p.current_stock <= p.minimum_stock
        UNION ALL
        SELECT 'supply'::text, s.id_supply, s.name,
               COALESCE(NULLIF(s.unit_of_measurement, ''), 'unid.'),
               COALESCE(s.current_stock, 0), COALESCE(s.minimum_stock, 0), 0
        FROM supplies s
        WHERE s.is_active = TRUE AND COALESCE(s.current_stock, 0) <= COALESCE(s.minimum_stock, 0)
      ), filtered AS (
        SELECT *, GREATEST(minimum_stock - current_stock, 0) AS difference,
               CASE WHEN current_stock < 0 THEN 'faltante' WHEN current_stock = 0 THEN 'agotado' ELSE 'critico' END AS classification,
               CASE WHEN current_stock < 0 THEN 0 WHEN current_stock = 0 THEN 1 ELSE 2 END AS class_rank
        FROM items
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      )`;
    return { sql, params };
  },
  summarySql: `SELECT COUNT(*)::int AS total,
                      COUNT(*) FILTER (WHERE item_type = 'product')::int AS products,
                      COUNT(*) FILTER (WHERE item_type = 'supply')::int AS supplies,
                      COUNT(*) FILTER (WHERE classification = 'faltante')::int AS faltante,
                      COUNT(*) FILTER (WHERE classification = 'agotado')::int AS agotado,
                      COUNT(*) FILTER (WHERE classification = 'critico')::int AS critico
               FROM filtered`,
  rowsSql: `SELECT item_type || '-' || id AS item_key, item_type, id, name, unit, current_stock, minimum_stock,
                   difference, classification, pending_commitments
            FROM filtered ORDER BY class_rank ASC, item_type ASC, name ASC, id ASC`,
  summaryLabels: (s) => [
    { label: 'Productos críticos', value: String(s.products) },
    { label: 'Insumos críticos', value: String(s.supplies) },
    { label: 'Faltantes / Agotados / Críticos', value: `${s.faltante} / ${s.agotado} / ${s.critico}` }
  ],
  notes: [
    'Incluye ítems activos con stock actual menor o igual al mínimo. No se suman stocks ni diferencias de unidades distintas.',
    'En productos, el stock es el saldo disponible neto: un valor negativo expresa faltantes comprometidos en pedidos, no unidades físicas negativas.',
    'La diferencia hasta el mínimo no es una orden de compra.'
  ],
  pdfColumns: [
    { header: 'Tipo', width: 0.9 },
    { header: 'Nombre', width: 2.8 },
    { header: 'Actual', width: 1.1, align: 'right' },
    { header: 'Mínimo', width: 1.1, align: 'right' },
    { header: 'Diferencia', width: 1.1, align: 'right' },
    { header: 'Clasificación', width: 2.2 }
  ],
  pdfRow: (r) => [
    r.item_type === 'product' ? 'Producto' : 'Insumo',
    r.name,
    `${formatQty(r.current_stock)} ${r.unit}`,
    `${formatQty(r.minimum_stock)} ${r.unit}`,
    `${formatQty(r.difference)} ${r.unit}`,
    `${CLASSIFICATIONS[r.classification]}${Number(r.pending_commitments) > 0 ? ` (faltante de pedidos: ${formatQty(r.pending_commitments)} ${r.unit})` : ''}${r.classification === 'critico' && Number(r.current_stock) === Number(r.minimum_stock) ? ' (igual al mínimo)' : ''}`
  ]
};

// ─────────────────────────── HU27 - Presupuestos por período ───────────────────────────
const budgetsReport = {
  key: 'budgets',
  slug: 'presupuestos-periodo',
  title: 'Informe de presupuestos por período',
  hu: 'HU27',
  adminOnly: true,
  itemLabel: 'estados',
  emptyMessage: 'No hay pedidos registrados en el período seleccionado.',
  normalize(query) {
    return parsePeriod(query);
  },
  async labels(client, f) {
    return [periodLabel(f, 'Fecha de registro del pedido'), { label: 'Agrupación', value: 'Estado actual del pedido' }];
  },
  base(f) {
    const sql = `
      WITH period_orders AS (
        SELECT id_order, status, total_budgeted FROM orders
        WHERE creation_date >= $1::date AND creation_date < ($2::date + INTERVAL '1 day')
      ), filtered AS (
        SELECT s.status, s.ord,
               COUNT(po.id_order)::int AS orders_count,
               COALESCE(SUM(po.total_budgeted), 0)::numeric(15,2) AS amount
        FROM unnest($3::text[]) WITH ORDINALITY AS s(status, ord)
        LEFT JOIN period_orders po ON po.status = s.status
        GROUP BY s.status, s.ord
      )`;
    return { sql, params: [f.from, f.to, ORDER_STATUSES] };
  },
  // Contado y sumado desde la cabecera: cada pedido una sola vez
  summarySql: `SELECT
      (SELECT COUNT(*)::int FROM period_orders) AS total_orders,
      (SELECT COUNT(*)::int FROM period_orders WHERE status <> 'cancelado') AS active_count,
      (SELECT COALESCE(SUM(total_budgeted), 0)::numeric(15,2) FROM period_orders WHERE status <> 'cancelado') AS active_amount,
      (SELECT CASE WHEN COUNT(*) > 0 THEN ROUND(SUM(total_budgeted) / COUNT(*), 2) ELSE 0 END::numeric(15,2)
         FROM period_orders WHERE status <> 'cancelado') AS active_average,
      (SELECT COUNT(*)::int FROM period_orders WHERE status = 'cancelado') AS cancelled_count,
      (SELECT COALESCE(SUM(total_budgeted), 0)::numeric(15,2) FROM period_orders WHERE status = 'cancelado') AS cancelled_amount,
      (SELECT COUNT(*)::int FROM filtered) AS total`,
  rowsSql: 'SELECT status, orders_count, amount FROM filtered ORDER BY ord ASC',
  isEmpty: (summary) => summary.total_orders === 0,
  summaryLabels: (s) => [
    { label: 'Pedidos no cancelados', value: String(s.active_count) },
    { label: 'Importe no cancelado', value: formatMoney(s.active_amount) },
    { label: 'Presupuesto promedio', value: formatMoney(s.active_average) },
    { label: 'Cancelados', value: `${s.cancelled_count} (${formatMoney(s.cancelled_amount)})` }
  ],
  notes: [
    'Importes presupuestados guardados en cada pedido (total de cabecera). No representan facturación ni cobros.',
    'Estados actuales al consultar. Los cancelados se informan aparte y no integran el promedio.'
  ],
  pdfColumns: [
    { header: 'Estado', width: 2 },
    { header: 'Pedidos', width: 1, align: 'right' },
    { header: 'Importe presupuestado', width: 2, align: 'right' }
  ],
  pdfRow: (r) => [statusName(r.status), String(r.orders_count), formatMoney(r.amount)]
};

// ─────────────────────────── HU28 - Productos solicitados ───────────────────────────
const requestedProductsReport = {
  key: 'requested-products',
  slug: 'productos-solicitados',
  title: 'Informe de productos solicitados',
  hu: 'HU28',
  adminOnly: true,
  itemLabel: 'productos',
  emptyMessage: 'Sin productos solicitados para los filtros seleccionados.',
  normalize(query) {
    return {
      ...parsePeriod(query),
      product: parseIdFilter(query, 'product'),
      sort: parseEnum(query, 'sort', ['amount', 'quantity'], 'amount')
    };
  },
  async labels(client, f) {
    const product = await lookupName(client, {
      table: 'products', idColumn: 'id_product', id: f.product, field: 'product', label: 'El producto', nameSql: 'name'
    });
    return [
      periodLabel(f, 'Fecha de registro del pedido'),
      { label: 'Producto', value: product },
      { label: 'Orden', value: f.sort === 'amount' ? 'Importe presupuestado (mayor primero)' : 'Cantidad solicitada (mayor primero)' }
    ];
  },
  base(f) {
    const params = [f.from, f.to];
    const where = [
      "o.creation_date >= $1::date AND o.creation_date < ($2::date + INTERVAL '1 day')",
      "o.status <> 'cancelado'"
    ];
    if (f.product !== 'all') { params.push(f.product); where.push(`op.id_product = $${params.length}`); }
    const sql = `
      WITH lines AS (
        SELECT op.id_order, op.id_product, op.quantity, op.subtotal
        FROM order_products op
        JOIN orders o ON o.id_order = op.id_order
        WHERE ${where.join(' AND ')}
      ), filtered AS (
        SELECT p.id_product, p.name, COALESCE(NULLIF(p.unit_of_measurement, ''), 'unid.') AS unit, p.is_active,
               SUM(l.quantity)::numeric(12,2) AS total_quantity,
               COUNT(DISTINCT l.id_order)::int AS orders_count,
               SUM(l.subtotal)::numeric(15,2) AS total_amount
        FROM lines l
        JOIN products p ON p.id_product = l.id_product
        GROUP BY p.id_product, p.name, p.unit_of_measurement, p.is_active
      )`;
    return { sql, params };
  },
  summarySql: `SELECT COUNT(*)::int AS total,
                      COALESCE(SUM(total_amount), 0)::numeric(15,2) AS total_amount,
                      (SELECT COUNT(DISTINCT id_order)::int FROM lines) AS distinct_orders,
                      COUNT(DISTINCT unit)::int AS distinct_units
               FROM filtered`,
  rowsSql: (f) => `SELECT id_product, name, unit, is_active, total_quantity, orders_count, total_amount
            FROM filtered
            ORDER BY ${f.sort === 'quantity' ? 'total_quantity' : 'total_amount'} DESC, name ASC, id_product ASC`,
  summaryLabels: (s) => [
    { label: 'Productos distintos', value: String(s.total) },
    { label: 'Importe presupuestado acumulado', value: formatMoney(s.total_amount) },
    { label: 'Pedidos distintos', value: String(s.distinct_orders) }
  ],
  notes: [
    'Excluye pedidos actualmente cancelados. Importes históricos: suma de los subtotales guardados en cada renglón.',
    'Las cantidades se expresan en la unidad de cada producto y no se suman entre productos.',
    'Un pedido puede contener varios productos: los pedidos por producto no son sumandos del total de pedidos.',
    'Representa productos solicitados, no ventas cobradas ni consumo físico de stock.'
  ],
  pdfColumns: [
    { header: 'Producto', width: 3 },
    { header: 'Cantidad solicitada', width: 1.5, align: 'right' },
    { header: 'Pedidos', width: 0.9, align: 'right' },
    { header: 'Importe presupuestado', width: 1.6, align: 'right' }
  ],
  pdfRow: (r) => [
    `${r.name}${r.is_active ? '' : ' (inactivo)'}`,
    `${formatQty(r.total_quantity)} ${r.unit}`,
    String(r.orders_count),
    formatMoney(r.total_amount)
  ]
};

// ─────────────────────────── HU29 - Movimientos de stock de productos ───────────────────────────
const stockMovementsReport = {
  key: 'stock-movements',
  slug: 'movimientos-stock',
  title: 'Listado global de movimientos de stock de productos',
  hu: 'HU29',
  adminOnly: false,
  itemLabel: 'movimientos',
  emptyMessage: 'No hay movimientos para los filtros seleccionados.',
  normalize(query) {
    return {
      ...parsePeriod(query),
      product: parseIdFilter(query, 'product'),
      type: parseEnum(query, 'type', ['all', ...MOVEMENT_TYPES], 'all'),
      user: parseIdFilter(query, 'user', { extra: ['none'] })
    };
  },
  async labels(client, f) {
    const product = await lookupName(client, {
      table: 'products', idColumn: 'id_product', id: f.product, field: 'product', label: 'El producto',
      nameSql: "name || ' (' || COALESCE(NULLIF(unit_of_measurement, ''), 'unid.') || ')'"
    });
    const user = f.user === 'none' ? 'Sin usuario registrado' : await lookupName(client, {
      table: 'users', idColumn: 'id_user', id: f.user, field: 'user', label: 'El usuario', nameSql: 'username'
    });
    return [
      periodLabel(f, 'Fecha del movimiento'),
      { label: 'Producto', value: product },
      { label: 'Tipo', value: f.type === 'all' ? 'Todos' : MOVEMENT_NAMES[f.type] },
      { label: 'Usuario', value: user }
    ];
  },
  base(f) {
    const params = [f.from, f.to];
    const where = ["m.created_at >= $1::date AND m.created_at < ($2::date + INTERVAL '1 day')"];
    if (f.product !== 'all') { params.push(f.product); where.push(`m.id_product = $${params.length}`); }
    if (f.type !== 'all') { params.push(f.type); where.push(`m.movement_type = $${params.length}`); }
    if (f.user === 'none') where.push('m.created_by IS NULL');
    else if (f.user !== 'all') { params.push(f.user); where.push(`m.created_by = $${params.length}`); }
    const sql = `
      WITH filtered AS (
        SELECT m.id_movement, m.created_at, m.id_product, m.movement_type, m.quantity, m.allocated_qty,
               m.previous_stock, m.new_stock, m.legacy,
               COALESCE(p.name, 'Producto no registrado') AS product_name,
               COALESCE(NULLIF(p.unit_of_measurement, ''), 'unid.') AS unit,
               COALESCE(p.is_active, FALSE) AS product_active,
               COALESCE(u.username, 'Sistema / sin usuario registrado') AS user_name,
               COALESCE(o.order_number, 'Sin orden asociada') AS order_number,
               COALESCE(NULLIF(TRIM(m.reason), ''), 'Sin motivo informado') AS reason
        FROM product_stock_movements m
        LEFT JOIN products p ON p.id_product = m.id_product
        LEFT JOIN users u ON u.id_user = m.created_by
        LEFT JOIN orders o ON o.id_order = m.id_order
        WHERE ${where.join(' AND ')}
      )`;
    return { sql, params };
  },
  summarySql: `SELECT COUNT(*)::int AS total,
                      COUNT(DISTINCT id_product)::int AS distinct_products,
                      COALESCE(SUM(quantity), 0)::numeric(12,2) AS net_variation,
                      MIN(unit) AS unit,
                      COUNT(*) FILTER (WHERE legacy)::int AS legacy_count
               FROM filtered`,
  rowsSql: `SELECT id_movement, ${DATETIME_SQL('created_at')} AS created_at, product_name, unit, product_active,
                   movement_type, quantity, allocated_qty, previous_stock, new_stock, user_name, order_number, reason, legacy
            FROM filtered ORDER BY created_at DESC, id_movement DESC`,
  // La variación neta solo se informa con un producto específico (misma unidad)
  adjustSummary: (s, f) => (f.product === 'all' ? { ...s, net_variation: null } : s),
  summaryLabels: (s) => [
    { label: 'Movimientos', value: String(s.total) },
    { label: 'Productos distintos', value: String(s.distinct_products) },
    ...(s.net_variation !== null && s.total > 0
      ? [{ label: 'Variación neta del período', value: `${formatQty(s.net_variation, { signed: true })} ${s.unit}` }]
      : [])
  ],
  notes: [
    'Cantidades con signo sobre el saldo disponible neto. La variación neta no es el stock actual.',
    'Liberación de compromiso: cierre de un faltante sin unidades físicas. Cobertura de faltante: asigna unidades libres a un pedido sin cambiar el saldo.',
    'Los movimientos anteriores a la corrección de stock se identifican como tales: un reintegro de ese período no prueba una recuperación física verificada.',
    'Cubre productos desde que existe la auditoría; no incluye movimientos de insumos.'
  ],
  pdfColumns: [
    { header: 'Fecha y hora', width: 1.15 },
    { header: 'Producto', width: 1.7 },
    { header: 'Tipo', width: 1.25 },
    { header: 'Cantidad', width: 0.85, align: 'right' },
    { header: 'Anterior', width: 0.8, align: 'right' },
    { header: 'Resultante', width: 0.85, align: 'right' },
    { header: 'Usuario / Orden', width: 1.35 },
    { header: 'Motivo', width: 2.6 }
  ],
  pdfRow: (r) => [
    formatDateTime(r.created_at),
    `${r.product_name} (${r.unit})${r.product_active ? '' : ' - inactivo'}`,
    `${MOVEMENT_NAMES[r.movement_type] || r.movement_type}${r.legacy ? ' (anterior a la corrección)' : ''}`,
    `${formatQty(r.quantity, { signed: true })}${Number(r.allocated_qty) > 0 ? ` (asigna ${formatQty(r.allocated_qty)})` : ''}`,
    formatQty(r.previous_stock),
    formatQty(r.new_stock),
    `${r.user_name}\n${r.order_number}`,
    r.reason
  ]
};

const REPORTS = {
  orders: ordersReport,
  'critical-stock': criticalStockReport,
  budgets: budgetsReport,
  'requested-products': requestedProductsReport,
  'stock-movements': stockMovementsReport
};

module.exports = { REPORTS, STATUS_NAMES, MOVEMENT_NAMES, MOVEMENT_TYPES, SITUATIONS, CLASSIFICATIONS };
