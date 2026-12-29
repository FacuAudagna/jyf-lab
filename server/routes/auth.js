const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../db/pool');
const verifyToken = require('../middleware/verifyToken');
const { sendEmail } = require('../utils/email');
const { validatePassword } = require('../domain/password');

const cleanUsername = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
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

const getAuthCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const rawSameSite = (process.env.COOKIE_SAMESITE || 'strict').toLowerCase();
  const sameSite = ['strict', 'lax', 'none'].includes(rawSameSite) ? rawSameSite : 'strict';
  // SameSite=None exige Secure=true en todos los navegadores modernos
  const secure = sameSite === 'none' ? true : isProduction;

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
  };
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { username, email, password } = req.body || {};
  const trimmedUsername = cleanUsername(username);
  const rawEmail = typeof email === 'string' ? email.trim() : '';
  const emailToStore = rawEmail === '' ? null : rawEmail;

  if (!trimmedUsername) {
    return res.status(400).json({ error: 'El nombre de usuario es obligatorio.' });
  }
  if (trimmedUsername.length > 100) {
    return res.status(400).json({ error: 'El nombre de usuario no puede superar los 100 caracteres.' });
  }
  if (emailToStore !== null) {
    if (emailToStore.length > 150) {
      return res.status(400).json({ error: 'El correo electrónico no puede superar los 150 caracteres.' });
    }
    if (!EMAIL_PATTERN.test(emailToStore)) {
      return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
    }
  }
  const passwordErr = validatePassword(password);
  if (passwordErr) {
    return res.status(400).json({ error: passwordErr, code: 'WEAK_PASSWORD' });
  }

  try {
    // 1. Verificar duplicados de nombre de usuario y (si se informó) de correo electrónico
    const usernameCheck = await pool.query(
      'SELECT id_user FROM users WHERE LOWER(username) = LOWER($1)',
      [trimmedUsername]
    );
    if (usernameCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Ese nombre de usuario ya está registrado.' });
    }

    if (emailToStore !== null) {
      const emailCheck = await pool.query(
        'SELECT id_user FROM users WHERE email IS NOT NULL AND LOWER(BTRIM(email)) = LOWER($1)',
        [emailToStore]
      );
      if (emailCheck.rows.length > 0) {
        return res.status(400).json({ error: 'Ese correo electrónico ya está registrado.' });
      }
    }

    // 2. Hash password
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    // 3. Si informó correo, requiere verificación; si no informó correo, queda activa al instante
    const requiresVerification = emailToStore !== null;
    const verificationToken = requiresVerification ? crypto.randomBytes(32).toString('hex') : null;
    const isVerified = !requiresVerification;

    // 4. Primer usuario obtiene rol 'admin'; el resto 'operador'
    const usersCount = await pool.query('SELECT COUNT(*) FROM users');
    const role = parseInt(usersCount.rows[0].count, 10) === 0 ? 'admin' : 'operador';

    // 5. Insertar usuario
    await pool.query(
      `INSERT INTO users (username, email, password_hash, verification_token, is_verified, role) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [trimmedUsername, emailToStore, hash, verificationToken, isVerified, role]
    );

    if (requiresVerification) {
      const frontendUrl = getFrontendUrl();
      const verifyLink = `${frontendUrl}/verify-email?token=${verificationToken}`;

      await sendEmail({
        to: emailToStore,
        subject: 'JYF Lab - Verifica tu cuenta',
        html: `
          <h1>Bienvenido a JYF Lab</h1>
          <p>Hola <strong>${trimmedUsername}</strong>, gracias por registrarte.</p>
          <p>Recordá que ingresarás al sistema con tu nombre de usuario: <strong>${trimmedUsername}</strong>.</p>
          <p>Por favor, verifica tu cuenta haciendo clic en el siguiente enlace:</p>
          <a href="${verifyLink}" style="display:inline-block;padding:10px 20px;background:#6366f1;color:white;text-decoration:none;border-radius:5px;">Verificar mi cuenta</a>
          <p>O copia y pega esta URL en tu navegador: <br> ${verifyLink}</p>
        `
      });

      return res.status(201).json({
        message: 'Usuario registrado. Por favor revisa tu email para verificar la cuenta.',
        requiresVerification: true
      });
    }

    return res.status(201).json({
      message: 'Cuenta creada correctamente. Ya podés iniciar sesión con tu nombre de usuario.',
      requiresVerification: false
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'El nombre de usuario o el correo electrónico ya está registrado.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// GET /api/auth/verify/:token
router.get('/verify/:token', async (req, res) => {
  const { token } = req.params;

  try {
    const result = await pool.query('SELECT id_user FROM users WHERE verification_token = $1 AND is_verified = FALSE', [token]);
    
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Token inválido o cuenta ya verificada.' });
    }

    // Update user to verified
    await pool.query('UPDATE users SET is_verified = TRUE, verification_token = NULL WHERE id_user = $1', [result.rows[0].id_user]);

    res.json({ message: 'Cuenta verificada correctamente. Ya puedes iniciar sesión.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/login (ingreso por nombre de usuario)
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  const trimmedUsername = cleanUsername(username);

  if (!trimmedUsername || typeof password !== 'string' || !password) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE LOWER(username) = LOWER($1)', [trimmedUsername]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const user = result.rows[0];

    // Solo exige verificación por correo si la cuenta tiene correo registrado pendiente de verificar
    if (user.email && !user.is_verified) {
      return res.status(403).json({ error: 'Debes verificar tu email antes de iniciar sesión.' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Después de validar la contraseña, para no revelar el estado de cuentas ajenas
    if (user.is_active === false) {
      return res.status(403).json({ error: 'Tu cuenta está deshabilitada. Contactá a un administrador.' });
    }

    const token = jwt.sign(
      { id: user.id_user, username: user.username, email: user.email || null, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.cookie('token', token, {
      ...getAuthCookieOptions(),
      maxAge: 8 * 60 * 60 * 1000
    });

    res.json({
      user: {
        id_user: user.id_user,
        username: user.username,
        email: user.email,
        role: user.role,
        is_active: user.is_active,
        is_verified: user.is_verified,
        created_at: user.created_at
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/forgot-password
// Requiere nombre de usuario y correo electrónico para enviar el enlace de cambio de contraseña.
// Por seguridad, solo envía el enlace si el correo coincide con el registrado en la cuenta.
router.post('/forgot-password', async (req, res) => {
  const { username, email } = req.body || {};
  const trimmedUsername = cleanUsername(username);
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';

  if (!trimmedUsername) {
    return res.status(400).json({ error: 'Ingresá tu nombre de usuario.' });
  }
  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    return res.status(400).json({ error: 'Ingresá un correo electrónico válido.' });
  }

  const genericMessage = 'Si los datos coinciden con una cuenta que tiene ese correo registrado, recibirás un enlace para cambiar tu contraseña.';

  try {
    const result = await pool.query(
      'SELECT id_user, username, email, is_active FROM users WHERE LOWER(username) = LOWER($1)',
      [trimmedUsername]
    );
    if (result.rows.length === 0) {
      return res.json({ message: genericMessage });
    }

    const user = result.rows[0];
    if (user.is_active === false || !user.email || user.email.trim().toLowerCase() !== trimmedEmail.toLowerCase()) {
      // Respuesta neutra para no revelar si el usuario existe o qué correo tiene asociado
      return res.json({ message: genericMessage });
    }

    // Generar token que expira en 1 hora
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 3600000); // 1 hora

    await pool.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id_user = $3',
      [resetToken, expires, user.id_user]
    );

    const frontendUrl = getFrontendUrl();
    const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

    await sendEmail({
      to: user.email,
      subject: 'JYF Lab - Cambio de Contraseña',
      html: `
        <h2>Recuperación de contraseña</h2>
        <p>Hola <strong>${user.username}</strong>, solicitaste restablecer tu contraseña.</p>
        <p>Hacé clic en el siguiente enlace para crear una nueva (es válido por 1 hora):</p>
        <a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#ef4444;color:white;text-decoration:none;border-radius:5px;">Restablecer Contraseña</a>
        <p>Si no fuiste vos, podés ignorar este correo de forma segura.</p>
      `
    });

    res.json({ message: genericMessage });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/password-reset-link - Usuario autenticado solicita enlace de cambio de contraseña por correo.
// Permite indicar un correo aunque la cuenta se haya creado sin email y opcionalmente guardarlo si la cuenta aún no tiene uno.
router.post('/password-reset-link', verifyToken, async (req, res) => {
  const { email, save_email } = req.body || {};
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    return res.status(400).json({ error: 'Ingresá un correo electrónico válido para enviar el enlace.' });
  }
  if (trimmedEmail.length > 150) {
    return res.status(400).json({ error: 'El correo electrónico no puede superar los 150 caracteres.' });
  }

  try {
    const userRes = await pool.query(
      'SELECT id_user, username, email, role, is_active, is_verified, created_at FROM users WHERE id_user = $1',
      [req.user.id]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    let user = userRes.rows[0];
    const shouldSaveEmail = Boolean(save_email) && !user.email;

    if (shouldSaveEmail) {
      const dup = await pool.query(
        'SELECT id_user FROM users WHERE email IS NOT NULL AND LOWER(BTRIM(email)) = LOWER($1) AND id_user <> $2',
        [trimmedEmail, req.user.id]
      );
      if (dup.rows.length > 0) {
        return res.status(409).json({
          error: 'Ese correo electrónico ya está asociado a otra cuenta.',
          code: 'EMAIL_ALREADY_EXISTS'
        });
      }
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 3600000); // 1 hora

    if (shouldSaveEmail) {
      const updated = await pool.query(
        `UPDATE users
         SET email = $1, reset_token = $2, reset_token_expires = $3
         WHERE id_user = $4
         RETURNING id_user, username, email, role, is_active, is_verified, created_at`,
        [trimmedEmail, resetToken, expires, req.user.id]
      );
      user = updated.rows[0];
    } else {
      await pool.query(
        'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id_user = $3',
        [resetToken, expires, req.user.id]
      );
    }

    const frontendUrl = getFrontendUrl();
    const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

    await sendEmail({
      to: trimmedEmail,
      subject: 'JYF Lab - Enlace para cambiar tu contraseña',
      html: `
        <h2>Cambio de contraseña</h2>
        <p>Hola <strong>${user.username}</strong>, solicitaste un enlace para cambiar tu contraseña desde Mi Perfil.</p>
        <p>Hacé clic en el siguiente botón para definir tu nueva contraseña (es válido por 1 hora):</p>
        <a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#6366f1;color:white;text-decoration:none;border-radius:5px;">Cambiar Contraseña</a>
        <p>Si no solicitaste este cambio, podés ignorar este correo.</p>
      `
    });

    res.json({
      message: `Te enviamos un enlace para cambiar tu contraseña a ${trimmedEmail}.`,
      email: trimmedEmail,
      user
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Ese correo electrónico ya está asociado a otra cuenta.',
        code: 'EMAIL_ALREADY_EXISTS'
      });
    }
    console.error('Error al solicitar enlace de cambio de contraseña:', err);
    res.status(500).json({ error: 'Error interno al enviar el enlace de cambio de contraseña.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body || {};

  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'El enlace de recuperación es inválido o ha expirado.' });
  }
  const passwordErr = validatePassword(newPassword);
  if (passwordErr) {
    return res.status(400).json({ error: passwordErr, code: 'WEAK_PASSWORD' });
  }

  try {
    const result = await pool.query(
      'SELECT id_user FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()',
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'El enlace de recuperación es inválido o ha expirado.' });
    }

    const user = result.rows[0];
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newPassword, salt);

    await pool.query(
      'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id_user = $2',
      [hash, user.id_user]
    );

    res.json({ message: 'Tu contraseña ha sido actualizada. Ya puedes iniciar sesión.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// GET /api/auth/me
router.get('/me', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id_user, username, email, role, is_active, is_verified, created_at FROM users WHERE id_user = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json({ user: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// PUT /api/auth/profile - Editar perfil propio (HU17 A): solo nombre de usuario.
// Opera estrictamente sobre req.user.id e ignora role, email, is_active y cualquier otro campo.
router.put('/profile', verifyToken, async (req, res) => {
  const nextUsername = cleanUsername(req.body?.username);
  if (!nextUsername) {
    return res.status(400).json({ error: 'El nombre de usuario es obligatorio.' });
  }
  if (nextUsername.length > 100) {
    return res.status(400).json({ error: 'El nombre de usuario no puede superar los 100 caracteres.' });
  }

  try {
    const dup = await pool.query(
      'SELECT id_user FROM users WHERE LOWER(username) = LOWER($1) AND id_user <> $2',
      [nextUsername, req.user.id]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({
        error: 'Ese nombre de usuario ya está en uso por otra cuenta.',
        code: 'USERNAME_ALREADY_EXISTS'
      });
    }

    const updated = await pool.query(
      `UPDATE users
       SET username = $1
       WHERE id_user = $2
       RETURNING id_user, username, email, role, is_active, is_verified, created_at`,
      [nextUsername, req.user.id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    res.json({
      message: 'Nombre de usuario actualizado correctamente.',
      user: updated.rows[0]
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Ese nombre de usuario ya está en uso por otra cuenta.',
        code: 'USERNAME_ALREADY_EXISTS'
      });
    }
    console.error('Error al actualizar perfil:', err);
    res.status(500).json({ error: 'Error interno al actualizar el perfil.' });
  }
});

// PUT /api/auth/password - Cambio de contraseña propio (HU17 A).
// IMPORTANTE: una clave actual incorrecta devuelve 400 (NO 401) para no disparar el interceptor global de sesión expirada.
// Invalida enlaces de recuperación previos (reset_token / reset_token_expires).
router.put('/password', verifyToken, async (req, res) => {
  const { current_password, new_password, confirm_password } = req.body || {};

  if (!current_password || !new_password || !confirm_password) {
    return res.status(400).json({ error: 'Completá la contraseña actual, la nueva contraseña y su confirmación.' });
  }
  if (typeof current_password !== 'string' || typeof new_password !== 'string' || typeof confirm_password !== 'string') {
    return res.status(400).json({ error: 'Los datos de contraseña no tienen un formato válido.' });
  }
  if (new_password !== confirm_password) {
    return res.status(400).json({ error: 'La nueva contraseña y su confirmación no coinciden.', code: 'PASSWORD_MISMATCH' });
  }
  const passwordErr = validatePassword(new_password);
  if (passwordErr) {
    return res.status(400).json({ error: passwordErr, code: 'WEAK_PASSWORD' });
  }

  try {
    const userRes = await pool.query('SELECT id_user, password_hash FROM users WHERE id_user = $1', [req.user.id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const validCurrent = await bcrypt.compare(current_password, userRes.rows[0].password_hash);
    if (!validCurrent) {
      return res.status(400).json({
        error: 'La contraseña actual es incorrecta.',
        code: 'INVALID_CURRENT_PASSWORD'
      });
    }

    if (new_password === current_password) {
      return res.status(400).json({
        error: 'La nueva contraseña debe ser diferente a la actual.',
        code: 'SAME_PASSWORD'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(new_password, salt);

    await pool.query(
      'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id_user = $2',
      [hash, req.user.id]
    );

    res.json({ message: 'Contraseña actualizada correctamente. Los enlaces de recuperación anteriores fueron invalidados.' });
  } catch (err) {
    console.error('Error al cambiar contraseña:', err);
    res.status(500).json({ error: 'Error interno al actualizar la contraseña.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', getAuthCookieOptions());
  res.json({ message: 'Sesión cerrada exitosamente' });
});

module.exports = router;
