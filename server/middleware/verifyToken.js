const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

const verifyToken = async (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ error: 'Acceso denegado. No se proporcionó un token.' });
  }

  let verified;
  try {
    verified = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }

  // El rol y la habilitación se leen de la base para que los cambios del administrador apliquen al instante
  try {
    const result = await pool.query('SELECT role, is_active FROM users WHERE id_user = $1', [verified.id]);
    const user = result.rows[0];
    if (!user || user.is_active === false) {
      return res.status(401).json({ error: 'Tu cuenta está deshabilitada. Contactá a un administrador.' });
    }
    req.user = { ...verified, role: user.role };
    next();
  } catch (err) {
    console.error('Error al validar la sesión:', err);
    res.status(500).json({ error: 'Error interno al validar la sesión.' });
  }
};

module.exports = verifyToken;
