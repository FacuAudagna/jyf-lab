const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  next();
});

// GET /api/users - Obtener todos los usuarios
router.get('/', verifyToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id_user, username, email, role, is_active, is_verified, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor al obtener usuarios' });
  }
});

// PUT /api/users/:id/role - Actualizar el rol de un usuario
router.put('/:id/role', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!['admin', 'operador'].includes(role)) {
    return res.status(400).json({ error: 'Rol inválido' });
  }

  try {
    // Evitar que un admin se quite el rol a sí mismo por error
    if (parseInt(id) === req.user.id && role !== 'admin') {
      return res.status(400).json({ error: 'No puedes quitarte el rol de administrador a ti mismo.' });
    }

    const result = await pool.query(
      'UPDATE users SET role = $1 WHERE id_user = $2 RETURNING id_user, username, role',
      [role, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({ message: 'Rol actualizado exitosamente', user: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor al actualizar rol' });
  }
});

// PATCH /api/users/:id/status - Habilitar o deshabilitar el acceso de un usuario
router.patch('/:id/status', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;

  if (typeof is_active !== 'boolean') {
    return res.status(400).json({ error: 'El estado indicado no es válido.' });
  }
  if (parseInt(id) === req.user.id && !is_active) {
    return res.status(400).json({ error: 'No podés deshabilitar tu propia cuenta.' });
  }

  try {
    const result = await pool.query(
      'UPDATE users SET is_active = $1 WHERE id_user = $2 RETURNING id_user, username, is_active',
      [is_active, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }
    const user = result.rows[0];
    res.json({
      message: `Usuario "${user.username}" ${is_active ? 'habilitado' : 'deshabilitado'} correctamente.`,
      user
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor al actualizar el estado del usuario.' });
  }
});

module.exports = router;
