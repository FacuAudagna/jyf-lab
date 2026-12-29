const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const requireAdmin = require('../middleware/requireAdmin');
const { sendEmail } = require('../utils/email');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getFrontendUrl = () => {
  if (process.env.FRONTEND_URL) {
    const firstOrigin = process.env.FRONTEND_URL.split(',')[0].trim();
    if (firstOrigin) return firstOrigin.replace(/\/+$/, '');
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.trim().replace(/\/+$/, '')}`;
  }
  return 'http://localhost:5173';
};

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

// POST /api/users/:id/send-password-reset - Permite al administrador enviar un enlace de cambio de contraseña a un correo
router.post('/:id/send-password-reset', verifyToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const trimmedEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    return res.status(400).json({ error: 'Ingresá un correo electrónico válido para enviar el enlace.' });
  }
  if (trimmedEmail.length > 150) {
    return res.status(400).json({ error: 'El correo electrónico no puede superar los 150 caracteres.' });
  }

  try {
    const result = await pool.query(
      'SELECT id_user, username, is_active FROM users WHERE id_user = $1',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const targetUser = result.rows[0];
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 3600000); // 1 hora

    await pool.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id_user = $3',
      [resetToken, expires, targetUser.id_user]
    );

    const frontendUrl = getFrontendUrl();
    const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

    await sendEmail({
      to: trimmedEmail,
      subject: 'JYF Lab - Restablecimiento de Contraseña',
      html: `
        <h2>Restablecimiento de contraseña</h2>
        <p>Hola <strong>${targetUser.username}</strong>, un administrador te envió un enlace para cambiar tu contraseña en JYF Lab.</p>
        <p>Hacé clic en el siguiente botón para definir tu nueva contraseña (válido por 1 hora):</p>
        <a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#6366f1;color:white;text-decoration:none;border-radius:5px;">Cambiar Contraseña</a>
        <p>Si no esperabas este correo, consultá con el administrador del taller.</p>
      `
    });

    res.json({
      message: `Enlace para cambiar la contraseña de "${targetUser.username}" enviado a ${trimmedEmail}.`,
      email: trimmedEmail
    });
  } catch (err) {
    console.error('Error al enviar restablecimiento por administrador:', err);
    res.status(500).json({ error: 'Error interno al enviar el enlace de cambio de contraseña.' });
  }
});

module.exports = router;
