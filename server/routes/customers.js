const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanText = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const normalizeEmail = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim().toLowerCase() : null);

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id) || id.length > 9) {
    return res.status(404).json({ error: 'Cliente no encontrado.' });
  }
  return next();
});

// Valida datos comunes del alta y la edición (teléfonos compartidos permitidos; email opcional y único normalizado)
const validateCustomerBody = (body = {}) => {
  const name = cleanText(body.name);
  const lastName = cleanText(body.last_name);
  const phone = cleanText(body.phone);
  const email = normalizeEmail(body.email);

  if (!name) return { error: 'El nombre o razón social del cliente es obligatorio.' };
  if (name.length > 100) return { error: 'El nombre o razón social no puede superar los 100 caracteres.' };
  if (lastName.length > 100) return { error: 'El apellido no puede superar los 100 caracteres.' };
  if (!phone) return { error: 'El teléfono es obligatorio.' };
  if (phone.length > 20) return { error: 'El teléfono no puede superar los 20 caracteres.' };
  if (email && email.length > 150) return { error: 'El correo electrónico no puede superar los 150 caracteres.' };
  if (email && !EMAIL_PATTERN.test(email)) return { error: 'El correo electrónico no tiene un formato válido.' };

  let prefsUpdate = null;
  if (body.preferences !== undefined && body.preferences !== null) {
    if (typeof body.preferences !== 'object' || Array.isArray(body.preferences)) {
      return { error: 'El formato de preferencias no es válido.' };
    }
    prefsUpdate = {};
    if (body.preferences.favorite_products !== undefined) {
      if (!Array.isArray(body.preferences.favorite_products)) {
        return { error: 'La lista de productos de interés debe ser un arreglo.' };
      }
      const ids = [];
      const seen = new Set();
      for (const rawId of body.preferences.favorite_products) {
        const idProd = Number(rawId);
        if (!Number.isInteger(idProd) || idProd <= 0) {
          return { error: 'La lista de productos de interés contiene un identificador inválido.' };
        }
        if (!seen.has(idProd)) {
          seen.add(idProd);
          ids.push(idProd);
        }
      }
      prefsUpdate.favorite_products = ids;
    }
    if (body.preferences.notes !== undefined) {
      if (body.preferences.notes !== null && typeof body.preferences.notes !== 'string') {
        return { error: 'Las notas de preferencias deben ser texto.' };
      }
      const cleanedNotes = typeof body.preferences.notes === 'string' ? body.preferences.notes.trim() : '';
      if (cleanedNotes.length > 500) {
        return { error: 'Las notas de preferencias no pueden superar los 500 caracteres.' };
      }
      prefsUpdate.notes = cleanedNotes;
    }
  }

  return { name, lastName, phone, email, prefsUpdate };
};

// Verifica que los productos referenciados en preferences.favorite_products existan en el catálogo
// (se admiten inactivos para conservar preferencias históricas).
const verifyProductIdsExist = async (ids) => {
  if (!ids || ids.length === 0) return null;
  const res = await pool.query('SELECT id_product FROM products WHERE id_product = ANY($1::int[])', [ids]);
  if (res.rows.length !== ids.length) {
    return 'Uno o más productos seleccionados en preferencias no existen en el catálogo.';
  }
  return null;
};

// GET /api/customers - Listar clientes con buscador, filtro de estado y conteo de pedidos/entregados
router.get('/', verifyToken, async (req, res) => {
  const { search, is_active } = req.query;

  let query = `
    SELECT c.id_customer, c.name, c.last_name, c.email, c.phone,
           COALESCE(c.preferences, '{}'::jsonb) AS preferences,
           c.is_active, c.registration_date, c.updated_at,
           COALESCE(oc.orders_count, 0)::int AS orders_count,
           COALESCE(oc.delivered_count, 0)::int AS delivered_count
    FROM customers c
    LEFT JOIN (
      SELECT id_customer,
             COUNT(*)::int AS orders_count,
             COUNT(*) FILTER (WHERE status = 'entregado')::int AS delivered_count
      FROM orders
      GROUP BY id_customer
    ) oc ON oc.id_customer = c.id_customer
    WHERE 1=1
  `;
  const values = [];

  if (is_active === 'true' || is_active === 'false') {
    values.push(is_active === 'true');
    query += ` AND c.is_active = $${values.length}`;
  }

  if (typeof search === 'string' && search.trim() !== '') {
    values.push(`%${search.trim()}%`);
    query += ` AND (
      c.name ILIKE $${values.length} OR
      c.last_name ILIKE $${values.length} OR
      CONCAT_WS(' ', c.name, c.last_name) ILIKE $${values.length} OR
      c.phone ILIKE $${values.length} OR
      c.email ILIKE $${values.length}
    )`;
  }

  query += ' ORDER BY c.is_active DESC, c.name ASC, c.last_name ASC, c.id_customer ASC';

  try {
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al listar clientes:', err);
    res.status(500).json({ error: 'Error interno al obtener clientes.' });
  }
});

// GET /api/customers/:id - Ficha completa del cliente: datos, preferencias resueltas (incl. inactivos) e historial
router.get('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    const custRes = await pool.query(`
      SELECT id_customer, name, last_name, email, phone,
             COALESCE(preferences, '{}'::jsonb) AS preferences,
             is_active, registration_date, updated_at
      FROM customers
      WHERE id_customer = $1
    `, [id]);

    if (custRes.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }

    const customer = custRes.rows[0];
    const prefs = customer.preferences && typeof customer.preferences === 'object' ? customer.preferences : {};
    const favIds = Array.isArray(prefs.favorite_products)
      ? prefs.favorite_products.map(Number).filter(n => Number.isInteger(n) && n > 0)
      : [];

    // Resolver productos de interés (conservando inactivos históricos)
    let favoriteProducts = [];
    if (favIds.length > 0) {
      const favRes = await pool.query(`
        SELECT id_product, name, COALESCE(NULLIF(unit_of_measurement, ''), 'unid.') AS unit_of_measurement, is_active
        FROM products
        WHERE id_product = ANY($1::int[])
        ORDER BY name ASC, id_product ASC
      `, [favIds]);
      favoriteProducts = favRes.rows;
    }

    // Todos los pedidos del cliente
    const ordersRes = await pool.query(`
      SELECT id_order, order_number, creation_date, delivery_date, status, total_budgeted, observaciones
      FROM orders
      WHERE id_customer = $1
      ORDER BY creation_date DESC, id_order DESC
    `, [id]);

    // Desglose de productos únicamente de compras efectivamente entregadas (status = 'entregado')
    const deliveredItemsRes = await pool.query(`
      SELECT op.id_order, op.id_order_product, op.id_product, op.quantity, op.unit_price_applied, op.subtotal,
             p.name AS product_name, COALESCE(NULLIF(p.unit_of_measurement, ''), 'unid.') AS unit_of_measurement,
             p.is_active AS product_is_active
      FROM order_products op
      JOIN orders o ON o.id_order = op.id_order
      JOIN products p ON p.id_product = op.id_product
      WHERE o.id_customer = $1 AND o.status = 'entregado'
      ORDER BY o.creation_date DESC, op.id_order_product ASC
    `, [id]);

    const itemsByOrder = new Map();
    for (const row of deliveredItemsRes.rows) {
      if (!itemsByOrder.has(row.id_order)) itemsByOrder.set(row.id_order, []);
      itemsByOrder.get(row.id_order).push(row);
    }

    const deliveredOrders = ordersRes.rows
      .filter(o => o.status === 'entregado')
      .map(o => ({ ...o, items: itemsByOrder.get(o.id_order) || [] }));

    // Resumen agregado de productos comprados en órdenes entregadas (separado de preferencias declaradas)
    const purchasedSummaryRes = await pool.query(`
      SELECT op.id_product, p.name AS product_name,
             COALESCE(NULLIF(p.unit_of_measurement, ''), 'unid.') AS unit_of_measurement,
             p.is_active AS product_is_active,
             SUM(op.quantity) AS total_quantity,
             COUNT(DISTINCT o.id_order)::int AS orders_count,
             MAX(o.creation_date) AS last_purchase_date
      FROM order_products op
      JOIN orders o ON o.id_order = op.id_order
      JOIN products p ON p.id_product = op.id_product
      WHERE o.id_customer = $1 AND o.status = 'entregado'
      GROUP BY op.id_product, p.name, p.unit_of_measurement, p.is_active
      ORDER BY orders_count DESC, total_quantity DESC, p.name ASC
    `, [id]);

    res.json({
      ...customer,
      favorite_products: favoriteProducts,
      orders: ordersRes.rows,
      delivered_orders: deliveredOrders,
      delivered_products_summary: purchasedSummaryRes.rows,
      orders_count: ordersRes.rows.length,
      delivered_count: deliveredOrders.length
    });
  } catch (err) {
    console.error('Error al consultar ficha de cliente:', err);
    res.status(500).json({ error: 'Error interno al consultar los datos del cliente.' });
  }
});

// POST /api/customers - Crear cliente (Admin y Operador).
// Teléfonos compartidos permitidos; correo opcional con control de duplicados normalizado y seguro ante concurrencia.
router.post('/', verifyToken, async (req, res) => {
  const validated = validateCustomerBody(req.body);
  if (validated.error) {
    return res.status(400).json({ error: validated.error });
  }
  const { name, lastName, phone, email, prefsUpdate } = validated;

  try {
    if (prefsUpdate?.favorite_products) {
      const prodErr = await verifyProductIdsExist(prefsUpdate.favorite_products);
      if (prodErr) return res.status(400).json({ error: prodErr });
    }

    if (email) {
      const existing = await pool.query(
        'SELECT id_customer FROM customers WHERE LOWER(BTRIM(email)) = $1',
        [email]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({
          error: 'Ya existe un cliente registrado con este correo electrónico.',
          code: 'EMAIL_ALREADY_EXISTS'
        });
      }
    }

    const initialPrefs = prefsUpdate || {};
    const result = await pool.query(
      `INSERT INTO customers (name, last_name, email, phone, preferences, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, TRUE, CURRENT_TIMESTAMP)
       RETURNING *`,
      [name, lastName, email, phone, JSON.stringify(initialPrefs)]
    );

    res.status(201).json({
      message: `Cliente "${result.rows[0].name}" registrado correctamente.`,
      customer: result.rows[0]
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Ya existe un cliente registrado con este correo electrónico.',
        code: 'EMAIL_ALREADY_EXISTS'
      });
    }
    console.error('Error al registrar cliente:', err);
    res.status(500).json({ error: 'Error interno al registrar el cliente.' });
  }
});

// PUT /api/customers/:id - Editar cliente (Solo Admin).
// Preserva las claves preexistentes en preferences (ej. tipo) al actualizar preferencias.
router.put('/:id', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const validated = validateCustomerBody(req.body);
  if (validated.error) {
    return res.status(400).json({ error: validated.error });
  }
  const { name, lastName, phone, email, prefsUpdate } = validated;

  try {
    const currentRes = await pool.query('SELECT * FROM customers WHERE id_customer = $1', [id]);
    if (currentRes.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }
    const current = currentRes.rows[0];

    if (prefsUpdate?.favorite_products) {
      const prodErr = await verifyProductIdsExist(prefsUpdate.favorite_products);
      if (prodErr) return res.status(400).json({ error: prodErr });
    }

    if (email) {
      const existing = await pool.query(
        'SELECT id_customer FROM customers WHERE LOWER(BTRIM(email)) = $1 AND id_customer <> $2',
        [email, id]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({
          error: 'Ya existe otro cliente registrado con este correo electrónico.',
          code: 'EMAIL_ALREADY_EXISTS'
        });
      }
    }

    // Fusión segura de preferences: mantiene claves existentes (como "tipo")
    const basePrefs = current.preferences && typeof current.preferences === 'object' && !Array.isArray(current.preferences)
      ? current.preferences
      : {};
    const mergedPrefs = prefsUpdate ? { ...basePrefs, ...prefsUpdate } : basePrefs;

    const nameChanged = (current.name || '') !== name || (current.last_name || '') !== lastName;

    const result = await pool.query(
      `UPDATE customers
       SET name = $1, last_name = $2, email = $3, phone = $4,
           preferences = $5::jsonb, updated_at = CURRENT_TIMESTAMP
       WHERE id_customer = $6
       RETURNING *`,
      [name, lastName, email, phone, JSON.stringify(mergedPrefs), id]
    );

    res.json({
      message: `Cliente "${result.rows[0].name}" actualizado correctamente.`,
      customer: result.rows[0],
      name_changed: nameChanged
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Ya existe otro cliente registrado con este correo electrónico.',
        code: 'EMAIL_ALREADY_EXISTS'
      });
    }
    console.error('Error al actualizar cliente:', err);
    res.status(500).json({ error: 'Error interno al actualizar el cliente.' });
  }
});

// PATCH /api/customers/:id/status - Baja lógica / Reactivación (Solo Admin).
router.patch('/:id/status', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body || {};

  if (typeof is_active !== 'boolean') {
    return res.status(400).json({ error: 'El parámetro is_active debe ser booleano (true o false).' });
  }

  try {
    const result = await pool.query(
      `UPDATE customers
       SET is_active = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id_customer = $2
       RETURNING *`,
      [is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }

    const actionText = is_active ? 'reactivado' : 'desactivado (baja lógica)';
    res.json({
      message: `Cliente "${result.rows[0].name}" ${actionText} correctamente.`,
      customer: result.rows[0]
    });
  } catch (err) {
    console.error('Error al cambiar estado del cliente:', err);
    res.status(500).json({ error: 'Error interno al cambiar el estado del cliente.' });
  }
});

module.exports = router;
