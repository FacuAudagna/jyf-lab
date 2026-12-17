const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id) || id.length > 9) {
    return res.status(404).json({ error: 'Insumo no encontrado.' });
  }
  next();
});

// GET /api/supplies - Listar insumos con filtros (búsqueda y estado) + Join con creador/modificador
router.get('/', verifyToken, async (req, res) => {
  const { name, is_active } = req.query;

  // Hacemos LEFT JOIN con users para traer los nombres (username) de creadores y modificadores
  let query = `
    SELECT s.*, 
           u1.username AS creator_name, 
           u2.username AS modifier_name
    FROM supplies s
    LEFT JOIN users u1 ON s.created_by = u1.id_user
    LEFT JOIN users u2 ON s.updated_by = u2.id_user
    WHERE 1=1
  `;
  const values = [];

  if (name) {
    values.push(`%${name}%`);
    query += ` AND s.name ILIKE $${values.length}`;
  }

  if (is_active !== undefined && is_active !== 'all') {
    values.push(is_active === 'true');
    query += ` AND s.is_active = $${values.length}`;
  }

  query += ' ORDER BY s.name ASC';

  try {
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor al obtener insumos' });
  }
});

// GET /api/supplies/critical-count - Cantidad de insumos activos en stock crítico (badge del menú lateral)
router.get('/critical-count', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT COUNT(*)::int AS count
      FROM supplies
      WHERE is_active = TRUE AND current_stock <= minimum_stock
    `);
    res.json({ count: result.rows[0].count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al calcular los insumos en stock crítico' });
  }
});

// GET /api/supplies/:id - Detalle de un insumo específico con Join
router.get('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(`
      SELECT s.*, 
             u1.username AS creator_name, 
             u2.username AS modifier_name
      FROM supplies s
      LEFT JOIN users u1 ON s.created_by = u1.id_user
      LEFT JOIN users u2 ON s.updated_by = u2.id_user
      WHERE s.id_supply = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Insumo no encontrado' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener el detalle del insumo' });
  }
});

// POST /api/supplies - Registrar un insumo (Solo Admin)
router.post('/', verifyToken, requireAdmin, async (req, res) => {
  const { name, unit_of_measurement, current_stock, minimum_stock, unit_cost, description, provider } = req.body;
  const userId = req.user.id; // ID del usuario autenticado actual

  // Validaciones obligatorias y de rango
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'El nombre del insumo es obligatorio.' });
  }
  if (!provider || provider.trim() === '') {
    return res.status(400).json({ error: 'El proveedor es obligatorio.' });
  }
  if (current_stock === undefined || current_stock === '') {
    return res.status(400).json({ error: 'El stock actual es obligatorio.' });
  }
  if (unit_cost === undefined || unit_cost === '') {
    return res.status(400).json({ error: 'El costo unitario es obligatorio.' });
  }

  const parsedCurrentStock = parseFloat(current_stock);
  const parsedMinimumStock = parseFloat(minimum_stock || 0);
  const parsedUnitCost = parseFloat(unit_cost);

  if (isNaN(parsedCurrentStock) || parsedCurrentStock < 0) {
    return res.status(400).json({ error: 'El stock actual debe ser un número mayor o igual a cero.' });
  }
  if (isNaN(parsedMinimumStock) || parsedMinimumStock < 0) {
    return res.status(400).json({ error: 'El stock mínimo debe ser un número mayor o igual a cero.' });
  }
  if (isNaN(parsedUnitCost) || parsedUnitCost <= 0) {
    return res.status(400).json({ error: 'El costo unitario debe ser un número mayor a cero.' });
  }

  try {
    // Validar unicidad de nombre en insumos activos
    const checkName = await pool.query(
      'SELECT id_supply FROM supplies WHERE name = $1 AND is_active = TRUE',
      [name.trim()]
    );
    if (checkName.rows.length > 0) {
      return res.status(400).json({ error: 'Ya existe un insumo activo con este nombre.' });
    }

    const result = await pool.query(
      `INSERT INTO supplies (name, unit_of_measurement, current_stock, minimum_stock, unit_cost, description, provider, is_active, created_by, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        name.trim(),
        unit_of_measurement,
        parsedCurrentStock,
        parsedMinimumStock,
        parsedUnitCost,
        description ? description.trim() : null,
        provider ? provider.trim() : null,
        true, // Siempre se crea activo, aunque el stock inicial sea 0
        userId, // Creado por
        userId  // Modificado por (inicialmente el mismo)
      ]
    );

    res.status(201).json({ message: 'Insumo registrado correctamente', supply: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor al registrar el insumo' });
  }
});

// PUT /api/supplies/:id - Modificar insumo (Solo Admin)
router.put('/:id', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { name, unit_of_measurement, current_stock, minimum_stock, unit_cost, description, provider } = req.body;
  const userId = req.user.id; // ID del usuario autenticado actual

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'El nombre del insumo es obligatorio.' });
  }
  if (!provider || provider.trim() === '') {
    return res.status(400).json({ error: 'El proveedor es obligatorio.' });
  }
  if (current_stock === undefined || current_stock === '') {
    return res.status(400).json({ error: 'El stock actual es obligatorio.' });
  }
  if (unit_cost === undefined || unit_cost === '') {
    return res.status(400).json({ error: 'El costo unitario es obligatorio.' });
  }

  const parsedCurrentStock = parseFloat(current_stock);
  const parsedMinimumStock = parseFloat(minimum_stock || 0);
  const parsedUnitCost = parseFloat(unit_cost);

  if (isNaN(parsedCurrentStock) || parsedCurrentStock < 0) {
    return res.status(400).json({ error: 'El stock actual debe ser un número mayor o igual a cero.' });
  }
  if (isNaN(parsedMinimumStock) || parsedMinimumStock < 0) {
    return res.status(400).json({ error: 'El stock mínimo debe ser un número mayor o igual a cero.' });
  }
  if (isNaN(parsedUnitCost) || parsedUnitCost <= 0) {
    return res.status(400).json({ error: 'El costo unitario debe ser un número mayor a cero.' });
  }

  try {
    // Validar que el insumo exista
    const checkSupply = await pool.query('SELECT * FROM supplies WHERE id_supply = $1', [id]);
    if (checkSupply.rows.length === 0) {
      return res.status(404).json({ error: 'Insumo no encontrado.' });
    }

    // Validar unicidad del nombre si se modificó
    if (checkSupply.rows[0].name !== name.trim()) {
      const checkName = await pool.query(
        'SELECT id_supply FROM supplies WHERE name = $1 AND is_active = TRUE AND id_supply <> $2',
        [name.trim(), id]
      );
      if (checkName.rows.length > 0) {
        return res.status(400).json({ error: 'Ya existe otro insumo activo con este nombre.' });
      }
    }

    const oldStock = parseFloat(checkSupply.rows[0].current_stock);
    const oldIsActive = checkSupply.rows[0].is_active;

    // La desactivación es solo manual; quedarse sin stock no da de baja el insumo
    let nextIsActive = oldIsActive;
    if (parsedCurrentStock > 0 && (oldStock === 0 || parsedCurrentStock > oldStock)) {
      nextIsActive = true; // Activar si se cargó stock (de 0 a >0 o si aumentó)
    }

    const result = await pool.query(
      `UPDATE supplies 
       SET name = $1, 
           unit_of_measurement = $2, 
           current_stock = $3, 
           minimum_stock = $4, 
           unit_cost = $5, 
           description = $6, 
           provider = $7, 
           is_active = $8,
           updated_by = $9, 
           updated_at = CURRENT_TIMESTAMP
       WHERE id_supply = $10
       RETURNING *`,
      [
        name.trim(),
        unit_of_measurement,
        parsedCurrentStock,
        parsedMinimumStock,
        parsedUnitCost,
        description ? description.trim() : null,
        provider ? provider.trim() : null,
        nextIsActive,
        userId, // Modificado por
        id
      ]
    );

    res.json({ message: 'Insumo modificado correctamente', supply: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno al modificar el insumo.' });
  }
});

// PATCH /api/supplies/:id/status - Baja lógica / Reactivación (Solo Admin)
router.patch('/:id/status', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;
  const userId = req.user.id;

  if (is_active === undefined) {
    return res.status(400).json({ error: 'El parámetro is_active es requerido.' });
  }

  try {
    const checkSupply = await pool.query('SELECT * FROM supplies WHERE id_supply = $1', [id]);
    if (checkSupply.rows.length === 0) {
      return res.status(404).json({ error: 'Insumo no encontrado.' });
    }

    // Si se va a reactivar, validar que no exista otro insumo con el mismo nombre activo
    if (is_active) {
      const checkName = await pool.query(
        'SELECT id_supply FROM supplies WHERE name = $1 AND is_active = TRUE AND id_supply <> $2',
        [checkSupply.rows[0].name, id]
      );
      if (checkName.rows.length > 0) {
        return res.status(400).json({ error: 'No se puede reactivar el insumo porque ya existe uno activo con el mismo nombre.' });
      }
    }

    const result = await pool.query(
      `UPDATE supplies 
       SET is_active = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id_supply = $3
       RETURNING *`,
      [is_active, userId, id]
    );

    const actionText = is_active ? 'reactivado' : 'desactivado (baja lógica)';
    res.json({ message: `Insumo ${actionText} correctamente`, supply: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al cambiar el estado del insumo.' });
  }
});

module.exports = router;
