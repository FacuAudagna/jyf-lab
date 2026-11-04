const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const PDFDocument = require('pdfkit');
const { recordProductMovement } = require('../db/stockMovements');

const ORDER_NUMBER_LOCK_KEY = 240001;

const STATUS_FLOW = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado'];
// Estados en los que la orden tiene su stock descontado (se descuenta al pasar a producción)
const STOCK_CONSUMED_STATUSES = ['en_produccion', 'completado', 'entregado'];

// Advertencia que el usuario puede aceptar reenviando la solicitud con la confirmación indicada
class ConfirmationRequired extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

const sendConfirmationRequired = (res, err) => res.status(409).json({
  requires_confirmation: true,
  code: err.code,
  warning: err.message,
  ...err.details
});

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
    const idProduct = parseInt(item.id_product, 10);
    if (!idProduct) return { error: 'Cada renglón debe tener un producto seleccionado.' };
    const qty = parseFloat(item.quantity);
    if (isNaN(qty) || qty <= 0) return { error: 'La cantidad solicitada debe ser estrictamente mayor a cero.' };
    if (seen.has(idProduct)) {
      return { error: 'Hay productos repetidos en la orden. Unificá los renglones del mismo producto sumando sus cantidades.' };
    }
    seen.add(idProduct);
    normalized.push({ id_product: idProduct, quantity: qty });
  }
  return { idCustomer, deliveryDate: String(delivery_date).slice(0, 10), items: normalized };
};

// La fecha de entrega se compara contra la fecha del servidor de base de datos.
// Una fecha pasada no se rechaza: requiere que el usuario la confirme (confirm_past_date).
const validateCustomerAndDate = async (client, idCustomer, deliveryDate, confirmPastDate) => {
  const customer = await client.query('SELECT 1 FROM customers WHERE id_customer = $1', [idCustomer]);
  if (customer.rows.length === 0) throw new Error('El cliente seleccionado no existe.');
  if (!deliveryDate || confirmPastDate) return;
  const dateCheck = await client.query('SELECT $1::date < CURRENT_DATE AS is_past', [deliveryDate]);
  if (dateCheck.rows[0].is_past) {
    throw new ConfirmationRequired(
      'PAST_DELIVERY_DATE',
      'La fecha estimada de entrega es anterior a hoy. ¿Querés guardar la orden igual?'
    );
  }
};

// Descuenta del stock lo requerido por la orden (HU23). Si falta stock y no se confirmó,
// lanza ConfirmationRequired con el detalle; si se confirmó, el stock puede quedar negativo.
const consumeOrderStock = async (client, order, userId, { allowNegative, reason }) => {
  const itemsRes = await client.query(`
    SELECT id_product, SUM(quantity) AS quantity
    FROM order_products
    WHERE id_order = $1
    GROUP BY id_product
    ORDER BY id_product
  `, [order.id_order]);

  // Bloqueo en orden de id para que dos órdenes concurrentes no se bloqueen mutuamente
  const lockedRes = await client.query(
    `SELECT id_product, name, current_stock, minimum_stock, unit_of_measurement
     FROM products WHERE id_product = ANY($1)
     ORDER BY id_product
     FOR UPDATE`,
    [itemsRes.rows.map(it => it.id_product)]
  );
  const lockedMap = new Map(lockedRes.rows.map(p => [p.id_product, p]));

  const stockCheck = itemsRes.rows.map((item) => {
    const prod = lockedMap.get(item.id_product);
    const stockActual = parseFloat(prod.current_stock);
    const requerido = parseFloat(item.quantity);
    return {
      id_product: prod.id_product,
      name: prod.name,
      unit: prod.unit_of_measurement,
      current_stock: stockActual,
      required: requerido,
      missing: Math.max(requerido - stockActual, 0)
    };
  });
  const missing = stockCheck.filter(it => it.missing > 0);

  if (missing.length > 0 && !allowNegative) {
    throw new ConfirmationRequired(
      'INSUFFICIENT_STOCK',
      `No hay stock suficiente para pasar la orden ${order.order_number} a EN PRODUCCIÓN.`,
      { missing, stock_check: stockCheck }
    );
  }

  const criticalWarnings = [];
  for (const item of itemsRes.rows) {
    const qty = parseFloat(item.quantity);
    const prodRes = await client.query(`
      UPDATE products
      SET current_stock = current_stock - $1, updated_at = CURRENT_TIMESTAMP
      WHERE id_product = $2
      RETURNING name, current_stock, minimum_stock;
    `, [qty, item.id_product]);

    const updatedProd = prodRes.rows[0];
    const newStock = parseFloat(updatedProd.current_stock);
    const wasShort = missing.some(m => m.id_product === item.id_product);
    await recordProductMovement(client, {
      idProduct: item.id_product,
      type: 'consumo',
      quantity: -qty,
      previousStock: parseFloat(lockedMap.get(item.id_product).current_stock),
      newStock,
      reason: wasShort ? `${reason} Confirmado con faltante de stock.` : reason,
      idOrder: order.id_order,
      userId
    });
    if (newStock <= parseFloat(updatedProd.minimum_stock)) {
      criticalWarnings.push({
        name: updatedProd.name,
        current_stock: newStock,
        minimum_stock: parseFloat(updatedProd.minimum_stock)
      });
    }
  }
  return { criticalWarnings, missing };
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

// Devuelve al stock lo consumido por la orden al pasar a producción.
// Las filas de productos se actualizan en orden de id para evitar bloqueos cruzados.
const restockOrder = async (client, order, userId, reason) => {
  const itemsRes = await client.query(`
    SELECT op.id_product, SUM(op.quantity) AS quantity, p.name, p.unit_of_measurement
    FROM order_products op
    JOIN products p ON op.id_product = p.id_product
    WHERE op.id_order = $1
    GROUP BY op.id_product, p.name, p.unit_of_measurement
    ORDER BY op.id_product
  `, [order.id_order]);

  const refunded = [];
  for (const item of itemsRes.rows) {
    const qty = parseFloat(item.quantity);
    const upd = await client.query(`
      UPDATE products
      SET current_stock = current_stock + $1, updated_at = CURRENT_TIMESTAMP
      WHERE id_product = $2
      RETURNING current_stock;
    `, [qty, item.id_product]);
    const newStock = parseFloat(upd.rows[0].current_stock);
    await recordProductMovement(client, {
      idProduct: item.id_product,
      type: 'reintegro',
      quantity: qty,
      previousStock: Math.round((newStock - qty) * 100) / 100,
      newStock,
      reason,
      idOrder: order.id_order,
      userId
    });
    refunded.push({ name: item.name, quantity: qty, unit: item.unit_of_measurement });
  }
  return refunded;
};

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) {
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
           c.id_customer, c.name AS customer_name, c.last_name AS customer_last_name,
           c.email AS customer_email, c.phone AS customer_phone,
           u1.username AS creator_username
    FROM orders o
    LEFT JOIN customers c ON o.id_customer = c.id_customer
    LEFT JOIN users u1 ON o.created_by = u1.id_user
    WHERE 1=1
  `;
  const values = [];

  if (search && search.trim() !== '') {
    values.push(`%${search.trim()}%`);
    query += ` AND (
      o.order_number ILIKE $${values.length} OR 
      c.name ILIKE $${values.length} OR 
      c.last_name ILIKE $${values.length} OR
      CONCAT(c.name, ' ', c.last_name) ILIKE $${values.length}
    )`;
  }

  if (status && status !== 'all') {
    values.push(status.toLowerCase());
    query += ` AND o.status = $${values.length}`;
  }

  const dateColumn = date_type === 'delivery' ? 'o.delivery_date' : 'o.creation_date';

  if (from && from.trim() !== '') {
    values.push(from.trim());
    query += ` AND ${dateColumn} >= $${values.length}::date`;
  }

  if (to && to.trim() !== '') {
    values.push(to.trim());
    // Si es timestamp (creation_date), sumamos 1 día o comparamos con fecha inclusiva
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

// GET /api/orders/:id - Ficha técnica completa de la orden
router.get('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;

  try {
    const orderRes = await pool.query(`
      SELECT o.*, 
             c.name AS customer_name, c.last_name AS customer_last_name, 
             c.email AS customer_email, c.phone AS customer_phone,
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

    // Detalle de productos solicitados con precios históricos congelados
    const itemsRes = await pool.query(`
      SELECT op.id_order_product, op.id_product, op.quantity, 
             op.unit_price_applied, op.subtotal,
             p.name AS product_name, p.unit_of_measurement
      FROM order_products op
      JOIN products p ON op.id_product = p.id_product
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

    res.json({
      ...order,
      items: itemsRes.rows,
      history: historyRes.rows,
      revert_targets: await getRevertTargets(pool, order)
    });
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

    const fechaEmision = order.creation_date ? new Date(order.creation_date).toLocaleDateString('es-AR') : '-';
    const fechaEntrega = order.delivery_date ? new Date(order.delivery_date).toLocaleDateString('es-AR') : '-';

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
        throw new Error(`El producto con ID ${item.id_product} no existe.`);
      }
      if (!prod.is_active) {
        throw new Error(`El producto "${prod.name}" no está activo para nuevos pedidos.`);
      }
    }

    // 2. Calcular subtotales y total general
    let totalBudgeted = 0;
    const processedItems = items.map(item => {
      const prod = prodMap.get(item.id_product);
      const qty = parseFloat(item.quantity);
      const unitPrice = parseFloat(prod.price);
      const subtotal = qty * unitPrice;
      totalBudgeted += subtotal;
      return {
        id_product: item.id_product,
        quantity: qty,
        unit_price_applied: unitPrice,
        subtotal
      };
    });

    // 3. Generar N° de orden correlativo (ORD-XXXXX)
    const orderNumber = await generateOrderNumber(client);

    // 4. Insertar cabecera de la orden
    const orderInsert = await client.query(`
      INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted, observaciones, created_by, updated_by)
      VALUES ($1, $2, $3, 'pendiente', $4, $5, $6, $6)
      RETURNING *;
    `, [orderNumber, idCustomer, deliveryDate, totalBudgeted, observaciones ? observaciones.trim() : null, userId]);

    const newOrder = orderInsert.rows[0];

    // 5. Insertar renglones en order_products
    for (const pItem of processedItems) {
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES ($1, $2, $3, $4, $5);
      `, [newOrder.id_order, pItem.id_product, pItem.quantity, pItem.unit_price_applied, pItem.subtotal]);
    }

    // 6. Registrar hito inicial en historial de estados
    await client.query(`
      INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by)
      VALUES ($1, NULL, 'pendiente', 'Orden de trabajo registrada formalmente en taller.', $2);
    `, [newOrder.id_order, userId]);

    await client.query('COMMIT');
    res.status(201).json({
      message: `Orden ${newOrder.order_number} registrada exitosamente.`,
      order: newOrder
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof ConfirmationRequired) return sendConfirmationRequired(res, err);
    console.error('Error al registrar orden:', err);
    res.status(400).json({ error: err.message || 'Error al procesar el alta del pedido.' });
  } finally {
    client.release();
  }
});

// PUT /api/orders/:id - Modificar orden (Solo permitido en estado 'pendiente')
router.put('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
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

    // Verificar que la orden exista y esté en 'pendiente'
    const checkOrder = await client.query('SELECT * FROM orders WHERE id_order = $1 FOR UPDATE', [id]);
    if (checkOrder.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }
    const currentOrder = checkOrder.rows[0];
    if (currentOrder.status !== 'pendiente') {
      throw new Error('Solo se pueden modificar los datos de una orden mientras esté en estado Pendiente.');
    }

    // Una orden atrasada puede editarse sin reprogramarla; solo se advierte la fecha pasada si cambia.
    const sameDate = await client.query('SELECT $1::date = $2::date AS same', [deliveryDate, currentOrder.delivery_date]);
    await validateCustomerAndDate(
      client,
      idCustomer,
      sameDate.rows[0].same ? null : deliveryDate,
      req.body.confirm_past_date === true
    );

    // Los productos que ya estaban en la orden conservan su precio congelado del alta
    const previousItems = await client.query(
      'SELECT id_product, unit_price_applied FROM order_products WHERE id_order = $1',
      [id]
    );
    const frozenPrices = new Map(previousItems.rows.map(r => [r.id_product, parseFloat(r.unit_price_applied)]));

    const productIds = items.map(it => it.id_product);
    const prodRes = await client.query(
      'SELECT id_product, name, price, is_active FROM products WHERE id_product = ANY($1)',
      [productIds]
    );
    const prodMap = new Map();
    prodRes.rows.forEach(p => prodMap.set(p.id_product, p));

    let totalBudgeted = 0;
    const processedItems = items.map(item => {
      const prod = prodMap.get(item.id_product);
      if (!prod) throw new Error(`El producto con ID ${item.id_product} no existe.`);
      const isPrevious = frozenPrices.has(item.id_product);
      if (!isPrevious && !prod.is_active) {
        throw new Error(`El producto "${prod.name}" no está activo para nuevos pedidos.`);
      }
      const unitPrice = isPrevious ? frozenPrices.get(item.id_product) : parseFloat(prod.price);
      const subtotal = item.quantity * unitPrice;
      totalBudgeted += subtotal;
      return {
        id_product: item.id_product,
        quantity: item.quantity,
        unit_price_applied: unitPrice,
        subtotal
      };
    });

    // Actualizar cabecera
    const updated = await client.query(`
      UPDATE orders
      SET id_customer = $1, delivery_date = $2, observaciones = $3, total_budgeted = $4,
          updated_by = $5, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $6
      RETURNING *;
    `, [idCustomer, deliveryDate, observaciones ? observaciones.trim() : null, totalBudgeted, userId, id]);

    // Eliminar renglones anteriores y reinsertar
    await client.query('DELETE FROM order_products WHERE id_order = $1', [id]);
    for (const pItem of processedItems) {
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES ($1, $2, $3, $4, $5);
      `, [id, pItem.id_product, pItem.quantity, pItem.unit_price_applied, pItem.subtotal]);
    }

    // Registrar en auditoría
    await client.query(`
      INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by)
      VALUES ($1, 'pendiente', 'pendiente', 'Datos del pedido modificados por el operador.', $2);
    `, [id, userId]);

    await client.query('COMMIT');
    res.json({
      message: `Orden ${updated.rows[0].order_number} modificada correctamente.`,
      order: updated.rows[0]
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof ConfirmationRequired) return sendConfirmationRequired(res, err);
    console.error('Error al editar orden:', err);
    res.status(400).json({ error: err.message || 'Error al actualizar el pedido.' });
  } finally {
    client.release();
  }
});

// PATCH /api/orders/:id/status - Transición de estado con validación secuencial y descuento de stock (HU22, HU23)
router.patch('/:id/status', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { next_status, notes } = req.body;
  const userId = req.user.id;

  if (!next_status) {
    return res.status(400).json({ error: 'El nuevo estado es requerido.' });
  }

  const normalizedNext = next_status.toLowerCase().trim();

  // Máquina de estados secuencial permitida
  const validTransitions = {
    'pendiente': ['en_diseno'],
    'en_diseno': ['en_produccion'],
    'en_produccion': ['completado'],
    'completado': ['entregado']
  };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Bloquear orden para evitar condiciones de carrera
    const orderRes = await client.query('SELECT * FROM orders WHERE id_order = $1 FOR UPDATE', [id]);
    if (orderRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }

    const order = orderRes.rows[0];
    const currentStatus = order.status;

    if (currentStatus === 'entregado' || currentStatus === 'cancelado') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `La orden se encuentra en estado terminal "${statusLabel(currentStatus)}" y no admite modificaciones posteriores.`
      });
    }

    const allowed = validTransitions[currentStatus] || [];
    if (!allowed.includes(normalizedNext)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `Transición no permitida: no se puede avanzar de "${statusLabel(currentStatus)}" a "${statusLabel(normalizedNext)}".`
      });
    }

    let criticalWarnings = [];
    let shortItems = [];

    // HU23: al pasar a 'en_produccion' se descuenta el stock; un faltante requiere confirmación
    if (normalizedNext === 'en_produccion') {
      const result = await consumeOrderStock(client, order, userId, {
        allowNegative: req.body.allow_negative_stock === true,
        reason: `Pase a producción de la orden ${order.order_number}.`
      });
      criticalWarnings = result.criticalWarnings;
      shortItems = result.missing;
    }

    // Actualizar estado de la orden
    const updateRes = await client.query(`
      UPDATE orders
      SET status = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $3
      RETURNING *;
    `, [normalizedNext, userId, id]);

    // Registrar en el historial de estados
    let historyNote = notes && notes.trim() ? notes.trim() : `Avanzado a ${statusLabel(normalizedNext)}`;
    if (shortItems.length > 0) {
      const shortList = shortItems.map(it => `${it.name} (faltaban ${it.missing} ${it.unit})`).join(', ');
      historyNote += ` | Avanzado con faltante de stock confirmado: ${shortList}.`;
    }
    await client.query(`
      INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by)
      VALUES ($1, $2, $3, $4, $5);
    `, [id, currentStatus, normalizedNext, historyNote, userId]);

    await client.query('COMMIT');

    res.json({
      message: `Orden ${order.order_number} avanzada a ${statusLabel(normalizedNext)} exitosamente.`,
      order: updateRes.rows[0],
      critical_warnings: criticalWarnings,
      short_items: shortItems
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof ConfirmationRequired) return sendConfirmationRequired(res, err);
    console.error('Error al cambiar estado de orden:', err);
    res.status(500).json({ error: err.message || 'Error interno al actualizar estado del pedido.' });
  } finally {
    client.release();
  }
});

// POST /api/orders/:id/cancel - Cancelar orden con motivo y restitución de stock (HU24)
router.post('/:id/cancel', verifyToken, async (req, res) => {
  const { id } = req.params;
  const reason = typeof req.body.cancellation_reason === 'string' ? req.body.cancellation_reason.trim() : '';
  const userId = req.user.id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const orderRes = await client.query('SELECT * FROM orders WHERE id_order = $1 FOR UPDATE', [id]);
    if (orderRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }

    const order = orderRes.rows[0];
    const currentStatus = order.status;

    if (currentStatus === 'entregado') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'No se permite cancelar órdenes de trabajo que ya se encuentren en estado ENTREGADO.'
      });
    }
    if (currentStatus === 'cancelado') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'La orden ya se encuentra cancelada.'
      });
    }

    // Si ya estaba en 'en_produccion' o 'completado', reponer el stock descontado
    const refundedItems = (currentStatus === 'en_produccion' || currentStatus === 'completado')
      ? await restockOrder(client, order, userId, `Cancelación de la orden ${order.order_number}.`)
      : [];

    // Actualizar orden a 'cancelado' (baja lógica)
    const updateRes = await client.query(`
      UPDATE orders
      SET status = 'cancelado', cancellation_reason = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $3
      RETURNING *;
    `, [reason || null, userId, id]);

    // Registrar en historial
    await client.query(`
      INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by)
      VALUES ($1, $2, 'cancelado', $3, $4);
    `, [id, currentStatus, reason ? `Motivo: ${reason}` : 'Cancelada sin motivo informado.', userId]);

    await client.query('COMMIT');

    res.json({
      message: `Orden ${order.order_number} cancelada exitosamente.`,
      order: updateRes.rows[0],
      refunded_items: refundedItems
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error al cancelar orden:', err);
    res.status(500).json({ error: err.message || 'Error interno al cancelar la orden de trabajo.' });
  } finally {
    client.release();
  }
});

// POST /api/orders/:id/revert - Volver la orden a un estado anterior o reactivar una cancelada.
// Body: { target_status, reason (opcional), allow_negative_stock }.
// Si la orden deja de estar en producción reintegra el stock; si una cancelada se reactiva
// en producción o completado, lo vuelve a descontar.
router.post('/:id/revert', verifyToken, async (req, res) => {
  const { id } = req.params;
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  const requestedTarget = typeof req.body.target_status === 'string' ? req.body.target_status.toLowerCase().trim() : '';
  const userId = req.user.id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const orderRes = await client.query('SELECT * FROM orders WHERE id_order = $1 FOR UPDATE', [id]);
    if (orderRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }

    const order = orderRes.rows[0];
    const currentStatus = order.status;
    const targets = await getRevertTargets(client, order);
    if (targets.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `La orden en estado "${statusLabel(currentStatus)}" no puede volver a un estado anterior.`
      });
    }

    // Sin destino explícito: el estado inmediato anterior (o el previo a la cancelación)
    const targetStatus = requestedTarget || targets[targets.length - 1];
    if (!targets.includes(targetStatus)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `La orden en estado "${statusLabel(currentStatus)}" no puede pasar a "${statusLabel(targetStatus)}".`
      });
    }

    const isReactivation = currentStatus === 'cancelado';
    const wasConsumed = STOCK_CONSUMED_STATUSES.includes(currentStatus);
    const willConsume = STOCK_CONSUMED_STATUSES.includes(targetStatus);
    const actionText = isReactivation ? 'Reactivación' : 'Retroceso';

    let refundedItems = [];
    let consumed = { criticalWarnings: [], missing: [] };
    if (wasConsumed && !willConsume) {
      refundedItems = await restockOrder(
        client, order, userId,
        `${actionText} de la orden ${order.order_number} a ${statusLabel(targetStatus)}.`
      );
    } else if (!wasConsumed && willConsume) {
      consumed = await consumeOrderStock(client, order, userId, {
        allowNegative: req.body.allow_negative_stock === true,
        reason: `${actionText} de la orden ${order.order_number} a ${statusLabel(targetStatus)}.`
      });
    }

    const updateRes = await client.query(`
      UPDATE orders
      SET status = $1, cancellation_reason = NULL, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id_order = $3
      RETURNING *;
    `, [targetStatus, userId, id]);

    let historyNote = reason ? `${actionText}: ${reason}` : `${actionText} a ${statusLabel(targetStatus)} sin motivo informado.`;
    if (consumed.missing.length > 0) {
      const shortList = consumed.missing.map(it => `${it.name} (faltaban ${it.missing} ${it.unit})`).join(', ');
      historyNote += ` | Confirmado con faltante de stock: ${shortList}.`;
    }
    await client.query(`
      INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by)
      VALUES ($1, $2, $3, $4, $5);
    `, [id, currentStatus, targetStatus, historyNote, userId]);

    await client.query('COMMIT');

    res.json({
      message: isReactivation
        ? `Orden ${order.order_number} reactivada en ${statusLabel(targetStatus)}.`
        : `Orden ${order.order_number} volvió a ${statusLabel(targetStatus)}.`,
      order: updateRes.rows[0],
      refunded_items: refundedItems,
      critical_warnings: consumed.criticalWarnings,
      short_items: consumed.missing
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof ConfirmationRequired) return sendConfirmationRequired(res, err);
    console.error('Error al retroceder estado de orden:', err);
    res.status(500).json({ error: 'Error interno al retroceder el estado de la orden.' });
  } finally {
    client.release();
  }
});

module.exports = router;
