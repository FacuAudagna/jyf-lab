const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');
const { recordProductMovement } = require('../db/stockMovements');
const { parseQtyInput, centsToNumber } = require('../domain/qty');
const { DomainError, sendDomainError } = require('../domain/errors');
const stock = require('../domain/stock');

// Totales de afectación por producto: faltantes, unidades respaldadas en pedidos y conservadas
const ALLOCATION_JOIN = `
  LEFT JOIN (
    SELECT id_product,
           SUM(pending_qty) AS pending_total,
           SUM(backed_qty) AS backed_total,
           SUM(conserved_qty) AS conserved_total
    FROM order_stock_lines GROUP BY id_product
  ) al ON al.id_product = p.id_product
`;
const ALLOCATION_COLUMNS = `
  COALESCE(al.pending_total, 0) AS pending_total,
  COALESCE(al.backed_total, 0) AS backed_total,
  COALESCE(al.conserved_total, 0) AS conserved_total
`;

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }
  next();
});

const validateProductData = ({ name, price, minimum_stock }) => {
  if (!name || name.trim() === '') return 'El nombre del producto es obligatorio.';
  if (price === undefined || price === '' || isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
    return 'El precio debe ser un número mayor a cero.';
  }
  const min = parseFloat(minimum_stock || 0);
  if (isNaN(min) || min < 0) return 'El stock mínimo debe ser un número mayor o igual a cero.';
  return null;
};

// GET /api/products - Listar productos
router.get('/', verifyToken, async (req, res) => {
  const { is_active, search } = req.query;
  let query = `SELECT p.*, ${ALLOCATION_COLUMNS} FROM products p ${ALLOCATION_JOIN} WHERE 1=1`;
  const values = [];

  if (is_active !== undefined && is_active !== 'all') {
    values.push(is_active === 'true');
    query += ` AND p.is_active = $${values.length}`;
  }

  if (typeof search === 'string' && search.trim()) {
    values.push(`%${search.trim()}%`);
    query += ` AND (p.name ILIKE $${values.length} OR p.description ILIKE $${values.length})`;
  }

  query += ' ORDER BY p.name ASC, p.id_product ASC';

  try {
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al listar productos:', err);
    res.status(500).json({ error: 'Error interno al obtener productos.' });
  }
});

// GET /api/products/:id - Detalle de un producto
router.get('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT p.*, ${ALLOCATION_COLUMNS} FROM products p ${ALLOCATION_JOIN} WHERE p.id_product = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error al obtener producto:', err);
    res.status(500).json({ error: 'Error interno al obtener el producto.' });
  }
});

// GET /api/products/:id/movements - Historial de movimientos de stock
router.get('/:id/movements', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    const product = await pool.query('SELECT 1 FROM products WHERE id_product = $1', [id]);
    if (product.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    const result = await pool.query(`
      SELECT m.id_movement, m.movement_type, m.quantity, m.previous_stock, m.new_stock,
             m.allocated_qty, m.legacy,
             m.reason, m.created_at, o.order_number, u.username AS author_name
      FROM product_stock_movements m
      LEFT JOIN orders o ON m.id_order = o.id_order
      LEFT JOIN users u ON m.created_by = u.id_user
      WHERE m.id_product = $1
      ORDER BY m.created_at DESC, m.id_movement DESC
    `, [id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener movimientos de stock:', err);
    res.status(500).json({ error: 'Error interno al obtener el historial de stock.' });
  }
});

// POST /api/products - Crear nuevo producto (solo administrador)
router.post('/', verifyToken, requireAdmin, async (req, res) => {
  const { name, unit_of_measurement, price, current_stock, minimum_stock, description } = req.body;

  const validationError = validateProductData(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }
  const parsedStock = parseFloat(current_stock || 0);
  if (isNaN(parsedStock) || parsedStock < 0) {
    return res.status(400).json({ error: 'El stock inicial debe ser un número mayor o igual a cero.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO products (name, unit_of_measurement, price, current_stock, minimum_stock, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING *`,
      [
        name.trim(),
        unit_of_measurement?.trim() || 'unid.',
        parseFloat(price),
        parsedStock,
        parseFloat(minimum_stock || 0),
        description ? description.trim() : null
      ]
    );
    const product = result.rows[0];
    if (parsedStock > 0) {
      await recordProductMovement(client, {
        idProduct: product.id_product,
        type: 'alta',
        quantity: parsedStock,
        previousStock: 0,
        newStock: parsedStock,
        reason: 'Stock inicial al registrar el producto.',
        userId: req.user.id
      });
    }
    await client.query('COMMIT');
    res.status(201).json({ message: `Producto "${product.name}" registrado correctamente.`, product });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error al crear producto:', err);
    res.status(500).json({ error: 'Error interno al crear el producto.' });
  } finally {
    client.release();
  }
});

// PUT /api/products/:id - Actualizar datos comerciales (solo administrador).
// El stock no se modifica acá: se usa PATCH /:id/stock para que quede registrado el movimiento.
router.put('/:id', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { name, unit_of_measurement, price, minimum_stock, description } = req.body;

  const validationError = validateProductData(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  try {
    const result = await pool.query(
      `UPDATE products
       SET name = $1, unit_of_measurement = $2, price = $3, minimum_stock = $4,
           description = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id_product = $6
       RETURNING *`,
      [
        name.trim(),
        unit_of_measurement?.trim() || 'unid.',
        parseFloat(price),
        parseFloat(minimum_stock || 0),
        description ? description.trim() : null,
        id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    res.json({ message: `Producto "${result.rows[0].name}" actualizado correctamente.`, product: result.rows[0] });
  } catch (err) {
    console.error('Error al actualizar producto:', err);
    res.status(500).json({ error: 'Error interno al actualizar el producto.' });
  }
});

// PATCH /api/products/:id/stock - Carga de mercadería o conteo de unidades libres (solo administrador).
// Body: { add_quantity, reason } o { counted_free (alias current_stock), reason }.
// Ambas operaciones respaldan los faltantes pendientes de pedidos por antigüedad del compromiso,
// sin volver a descontar: esa demanda ya estaba reflejada en el saldo neto.
router.patch('/:id/stock', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { add_quantity, reason } = req.body;
  const counted = req.body.counted_free !== undefined ? req.body.counted_free : req.body.current_stock;
  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';

  let mode;
  let value;
  try {
    if (add_quantity !== undefined) {
      mode = 'carga';
      value = parseQtyInput(add_quantity, 'La cantidad a agregar', { allowZero: false });
    } else if (counted !== undefined) {
      mode = 'ajuste';
      value = parseQtyInput(counted, 'Las unidades libres contadas');
    } else {
      return res.status(400).json({ error: 'Debe especificar add_quantity o counted_free.' });
    }
  } catch (err) {
    return res.status(400).json({ error: err.message, code: err.code });
  }

  let opKey;
  try {
    opKey = stock.parseOperationKey(req.body.request_id);
  } catch (err) {
    return sendDomainError(res, err);
  }
  // Una carga o conteo reenviado con la misma clave no se aplica dos veces (alcance: producto, tipo, actor y contenido)
  const scope = {
    scopeType: 'product',
    scopeId: parseInt(id, 10),
    type: mode === 'carga' ? 'carga_stock' : 'conteo_stock',
    userId: req.user.id,
    fingerprint: stock.requestFingerprint(mode === 'carga' ? 'carga_stock' : 'conteo_stock', req.body)
  };

  const client = await pool.connect();
  try {
    await stock.beginStockTransaction(client);
    const replay = await stock.findOperation(client, opKey, scope);
    if (replay) {
      await client.query('ROLLBACK');
      return res.json({ ...replay, idempotent_replay: true });
    }
    const products = await stock.lockProducts(client, [parseInt(id, 10)]);
    const product = products.get(parseInt(id, 10));
    if (!product) throw new DomainError(404, 'PRODUCT_NOT_FOUND', 'Producto no encontrado.');
    const previous = product.balance;

    const result = mode === 'carga'
      ? await stock.registerLoad(client, product, value, { userId: req.user.id, reason: trimmedReason || null })
      : await stock.registerCount(client, product, value, { userId: req.user.id, reason: trimmedReason || null });
    const fresh = await client.query(
      `SELECT p.*, ${ALLOCATION_COLUMNS} FROM products p ${ALLOCATION_JOIN} WHERE p.id_product = $1`,
      [product.id_product]
    );

    const unit = product.unit;
    const coveredText = result.covered.length > 0
      ? ` Cubrió faltantes de: ${result.covered.map(c => `${c.order_number} (${stock.fmt(Math.round(c.quantity * 100))} ${unit})`).join(', ')}.`
      : '';
    let message;
    if (mode === 'carga') {
      // Unidades como "unid." ya terminan en punto: no duplicarlo al cerrar la oración
      const end = (text) => (text.endsWith('.') ? text : `${text}.`);
      message = `Carga registrada en "${product.name}": ${end(`+${stock.fmt(value)} ${unit}`)} Saldo disponible neto: ${end(`${stock.fmt(previous)} → ${stock.fmt(product.balance)} ${unit}`)}${coveredText}`;
    } else if (result.delta === 0) {
      message = `Conteo registrado en "${product.name}": coincide con el sistema (saldo neto ${stock.fmt(product.balance)} ${unit}).${coveredText}`;
    } else {
      const pendingText = result.pendingTotal > 0
        ? ` (${stock.fmt(value)} libres contadas menos ${stock.fmt(result.pendingTotal)} comprometidas sin cobertura)`
        : '';
      message = `Ajuste registrado en "${product.name}": saldo neto de ${stock.fmt(previous)} a ${stock.fmt(product.balance)} ${unit}${pendingText}.${coveredText}`;
    }
    const response = {
      message,
      product: fresh.rows[0],
      covered_orders: result.covered,
      pending_before: centsToNumber(result.pendingTotal || 0)
    };
    // La respuesta se guarda en la misma transacción que el efecto
    await stock.saveOperation(client, opKey, { ...scope, response });
    await client.query('COMMIT');
    res.json(response);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (sendDomainError(res, err)) return;
    console.error('Error al ajustar stock de producto:', err);
    res.status(500).json({ error: 'Error interno al actualizar stock.' });
  } finally {
    client.release();
  }
});

// PATCH /api/products/:id/status - Baja lógica o reactivación (solo administrador)
router.patch('/:id/status', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;

  if (typeof is_active !== 'boolean') {
    return res.status(400).json({ error: 'El estado indicado no es válido.' });
  }

  try {
    const result = await pool.query(
      `UPDATE products SET is_active = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id_product = $2 RETURNING *`,
      [is_active, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    const product = result.rows[0];
    res.json({
      message: is_active
        ? `Producto "${product.name}" reactivado: vuelve a estar disponible para nuevos pedidos.`
        : `Producto "${product.name}" desactivado: ya no se ofrece en nuevos pedidos.`,
      product
    });
  } catch (err) {
    console.error('Error al cambiar estado del producto:', err);
    res.status(500).json({ error: 'Error interno al cambiar el estado del producto.' });
  }
});

module.exports = router;
