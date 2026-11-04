const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');
const { recordProductMovement } = require('../db/stockMovements');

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
  let query = 'SELECT * FROM products WHERE 1=1';
  const values = [];

  if (is_active !== undefined && is_active !== 'all') {
    values.push(is_active === 'true');
    query += ` AND is_active = $${values.length}`;
  }

  if (search) {
    values.push(`%${search.trim()}%`);
    query += ` AND (name ILIKE $${values.length} OR description ILIKE $${values.length})`;
  }

  query += ' ORDER BY name ASC';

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
    const result = await pool.query('SELECT * FROM products WHERE id_product = $1', [id]);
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

// PATCH /api/products/:id/stock - Carga de mercadería o ajuste por conteo físico (solo administrador)
router.patch('/:id/stock', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { add_quantity, current_stock, reason } = req.body;
  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';

  let mode;
  let value;
  if (add_quantity !== undefined) {
    mode = 'carga';
    value = parseFloat(add_quantity);
    if (isNaN(value) || value <= 0) {
      return res.status(400).json({ error: 'La cantidad a agregar debe ser mayor a cero.' });
    }
  } else if (current_stock !== undefined) {
    mode = 'ajuste';
    value = parseFloat(current_stock);
    if (isNaN(value) || value < 0) {
      return res.status(400).json({ error: 'El stock contado debe ser mayor o igual a cero.' });
    }
  } else {
    return res.status(400).json({ error: 'Debe especificar add_quantity o current_stock.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT * FROM products WHERE id_product = $1 FOR UPDATE', [id]);
    if (current.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    const previousStock = parseFloat(current.rows[0].current_stock);
    const newStock = Math.round((mode === 'carga' ? previousStock + value : value) * 100) / 100;
    // Un conteo que coincide con el sistema se registra igual como control realizado
    const isVerifiedCount = mode === 'ajuste' && newStock === previousStock;

    const result = await client.query(
      `UPDATE products SET current_stock = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id_product = $2 RETURNING *`,
      [newStock, id]
    );
    await recordProductMovement(client, {
      idProduct: parseInt(id, 10),
      type: mode,
      quantity: Math.round((newStock - previousStock) * 100) / 100,
      previousStock,
      newStock,
      reason: trimmedReason || (isVerifiedCount ? 'Conteo verificado sin diferencias.' : null),
      userId: req.user.id
    });
    await client.query('COMMIT');

    const product = result.rows[0];
    let message;
    if (mode === 'carga') {
      message = `Carga registrada en "${product.name}": +${value} (stock actual: ${newStock} ${product.unit_of_measurement})`;
    } else if (isVerifiedCount) {
      message = `Conteo registrado en "${product.name}": coincide con el sistema (${newStock} ${product.unit_of_measurement})`;
    } else {
      message = `Ajuste registrado en "${product.name}": de ${previousStock} a ${newStock} ${product.unit_of_measurement}`;
    }
    res.json({
      message,
      product
    });
  } catch (err) {
    await client.query('ROLLBACK');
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
