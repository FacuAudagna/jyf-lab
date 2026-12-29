// Acceso por nombre de usuario, correo opcional en registro/usuarios, migración 006
// y flujos de solicitud de correo para cambio/recuperación de contraseña.
const { TEST_DB } = require('./helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/api');
const { recreateSchema, withClient, migrate, OLD_SCHEMA_FILE } = require('./helpers/db');
const { sentTestEmails } = require('../utils/email');

let admin;
let operatorWithEmail;

before(async () => {
  await h.start();
  sentTestEmails.length = 0;
  admin = await h.createUser('admin', 'admin_auth');
  operatorWithEmail = await h.createUser('operador', 'oper_con_mail');
});

after(async () => {
  await h.stop();
});

test('Registro sin correo crea cuenta activa e ingresa directamente con nombre de usuario', async () => {
  sentTestEmails.length = 0;

  const reg = await h.request('POST', '/api/auth/register', {
    body: { username: 'taller_juan', password: 'Password123' }
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  assert.equal(reg.body.requiresVerification, false);
  assert.equal(sentTestEmails.length, 0);

  // Ingreso con nombre de usuario (insensible a mayúsculas)
  const loginOk = await h.request('POST', '/api/auth/login', {
    body: { username: 'TALLER_JUAN', password: 'Password123' }
  });
  assert.equal(loginOk.status, 200, JSON.stringify(loginOk.body));
  assert.equal(loginOk.body.user.username, 'taller_juan');
  assert.equal(loginOk.body.user.email, null);
  assert.equal(loginOk.body.user.is_verified, true);

  // Permite múltiples usuarios sin correo (NULL en users.email)
  const reg2 = await h.request('POST', '/api/auth/register', {
    body: { username: 'taller_maria', email: '   ', password: 'Password123' }
  });
  assert.equal(reg2.status, 201, JSON.stringify(reg2.body));
  assert.equal(reg2.body.requiresVerification, false);

  // Login enviando solo email sin username es rechazado
  const loginOnlyEmail = await h.request('POST', '/api/auth/login', {
    body: { email: operatorWithEmail.email, password: 'clave-de-prueba' }
  });
  assert.equal(loginOnlyEmail.status, 401);
});

test('Registro con correo opcional requiere verificación y luego ingresa por nombre de usuario', async () => {
  sentTestEmails.length = 0;

  // Formato inválido rechazado
  const badEmail = await h.request('POST', '/api/auth/register', {
    body: { username: 'usuario_mal_mail', email: 'no-es-email', password: 'Password123' }
  });
  assert.equal(badEmail.status, 400);

  // Registro con email válido
  const reg = await h.request('POST', '/api/auth/register', {
    body: { username: 'taller_lucas', email: 'lucas@taller.local', password: 'Password123' }
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  assert.equal(reg.body.requiresVerification, true);
  assert.equal(sentTestEmails.length, 1);
  assert.equal(sentTestEmails[0].to, 'lucas@taller.local');

  // Antes de verificar -> 403
  const blocked = await h.request('POST', '/api/auth/login', {
    body: { username: 'taller_lucas', password: 'Password123' }
  });
  assert.equal(blocked.status, 403);

  // Verificar con el token guardado
  const row = (await h.pool.query('SELECT verification_token FROM users WHERE username = $1', ['taller_lucas'])).rows[0];
  const verify = await h.request('GET', `/api/auth/verify/${row.verification_token}`);
  assert.equal(verify.status, 200);

  // Después de verificar -> login OK con username
  const loginOk = await h.request('POST', '/api/auth/login', {
    body: { username: 'taller_lucas', password: 'Password123' }
  });
  assert.equal(loginOk.status, 200);

  // Email duplicado (insensible a mayúsculas) rechazado
  const dupEmail = await h.request('POST', '/api/auth/register', {
    body: { username: 'otro_usuario', email: 'LUCAS@TALLER.LOCAL', password: 'Password123' }
  });
  assert.equal(dupEmail.status, 400);
});

test('Cambio y recuperación de contraseña solicitando correo: forgot-password, Mi Perfil y administrador', async () => {
  sentTestEmails.length = 0;

  // 1. forgot-password valida username y email obligatorios
  assert.equal((await h.request('POST', '/api/auth/forgot-password', { body: { email: 'a@b.com' } })).status, 400);
  assert.equal((await h.request('POST', '/api/auth/forgot-password', { body: { username: 'taller_juan', email: 'invalido' } })).status, 400);

  // 2. Cuenta sin correo NO permite secuestro no autenticado vía forgot-password
  const noEmailForgot = await h.request('POST', '/api/auth/forgot-password', {
    body: { username: 'taller_juan', email: 'atacante@evil.local' }
  });
  assert.equal(noEmailForgot.status, 200);
  assert.equal(sentTestEmails.length, 0);
  const juanRow = (await h.pool.query('SELECT id_user, reset_token FROM users WHERE username = $1', ['taller_juan'])).rows[0];
  assert.equal(juanRow.reset_token, null);

  // 3. Cuenta con correo registrado y coincidente -> envía enlace y permite cambiar clave
  const matchForgot = await h.request('POST', '/api/auth/forgot-password', {
    body: { username: 'taller_lucas', email: 'LUCAS@taller.local' }
  });
  assert.equal(matchForgot.status, 200);
  assert.equal(sentTestEmails.length, 1);
  assert.equal(sentTestEmails[0].to, 'lucas@taller.local');

  const lucasToken = (await h.pool.query('SELECT reset_token FROM users WHERE username = $1', ['taller_lucas'])).rows[0].reset_token;
  assert.ok(lucasToken);
  assert.equal((await h.request('POST', '/api/auth/reset-password', {
    body: { token: lucasToken, newPassword: 'LucasNueva123' }
  })).status, 200);
  assert.equal((await h.request('POST', '/api/auth/login', {
    body: { username: 'taller_lucas', password: 'LucasNueva123' }
  })).status, 200);

  // 4. Usuario autenticado sin correo solicita enlace desde Mi Perfil y opcionalmente guarda el correo
  sentTestEmails.length = 0;
  const jwt = require('jsonwebtoken');
  const juanAuth = {
    id_user: juanRow.id_user,
    token: jwt.sign({ id: juanRow.id_user, username: 'taller_juan', email: null, role: 'operador' }, process.env.JWT_SECRET, { expiresIn: '1h' })
  };

  // Sin sesión -> 401
  assert.equal((await h.request('POST', '/api/auth/password-reset-link', { body: { email: 'juan@taller.local' } })).status, 401);

  // Intentar guardar un correo ya usado por otra cuenta -> 409
  const conflictSave = await h.request('POST', '/api/auth/password-reset-link', {
    user: juanAuth,
    body: { email: 'lucas@taller.local', save_email: true }
  });
  assert.equal(conflictSave.status, 409);

  // Guardar correo nuevo y recibir enlace
  const profileReset = await h.request('POST', '/api/auth/password-reset-link', {
    user: juanAuth,
    body: { email: 'juan@taller.local', save_email: true }
  });
  assert.equal(profileReset.status, 200, JSON.stringify(profileReset.body));
  assert.equal(profileReset.body.user.email, 'juan@taller.local');
  assert.equal(sentTestEmails.length, 1);
  assert.equal(sentTestEmails[0].to, 'juan@taller.local');

  const juanToken = (await h.pool.query('SELECT reset_token FROM users WHERE username = $1', ['taller_juan'])).rows[0].reset_token;
  assert.equal((await h.request('POST', '/api/auth/reset-password', {
    body: { token: juanToken, newPassword: 'JuanNueva123' }
  })).status, 200);
  assert.equal((await h.request('POST', '/api/auth/login', {
    body: { username: 'taller_juan', password: 'JuanNueva123' }
  })).status, 200);

  // 5. Administrador envía enlace de cambio de contraseña a usuario sin correo
  sentTestEmails.length = 0;
  const mariaId = (await h.pool.query('SELECT id_user FROM users WHERE username = $1', ['taller_maria'])).rows[0].id_user;

  // Operador no puede -> 403
  assert.equal((await h.request('POST', `/api/users/${mariaId}/send-password-reset`, {
    user: operatorWithEmail,
    body: { email: 'maria@taller.local' }
  })).status, 403);

  // Admin sí puede -> 200 y María puede cambiar su contraseña
  const adminReset = await h.request('POST', `/api/users/${mariaId}/send-password-reset`, {
    user: admin,
    body: { email: 'maria@taller.local' }
  });
  assert.equal(adminReset.status, 200, JSON.stringify(adminReset.body));
  assert.equal(sentTestEmails.length, 1);
  assert.equal(sentTestEmails[0].to, 'maria@taller.local');

  const mariaToken = (await h.pool.query('SELECT reset_token FROM users WHERE id_user = $1', [mariaId])).rows[0].reset_token;
  assert.equal((await h.request('POST', '/api/auth/reset-password', {
    body: { token: mariaToken, newPassword: 'MariaNueva123' }
  })).status, 200);
  assert.equal((await h.request('POST', '/api/auth/login', {
    body: { username: 'taller_maria', password: 'MariaNueva123' }
  })).status, 200);
});

test('Migración 006: permite users.email NULL sobre una base anterior y rechaza duplicados normalizados', async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, (c) => c.query(`
    INSERT INTO users (username, email, password_hash, role, is_verified)
    VALUES ('u1', 'uno@taller.local', 'x', 'admin', TRUE),
           ('u2', '   ', 'x', 'operador', TRUE)
  `));

  const applied = await migrate(TEST_DB);
  const m006 = applied.find(m => m.id === '006_users_optional_email');
  assert.ok(m006, 'Debe aplicarse la migración 006');
  assert.equal(m006.result.normalized_email_index_created, true);

  await withClient(TEST_DB, async (c) => {
    const u2 = (await c.query("SELECT email FROM users WHERE username = 'u2'")).rows[0];
    assert.equal(u2.email, null);

    // Permite insertar más usuarios con email NULL
    await c.query("INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ('u3', NULL, 'x', 'operador', TRUE)");

    // Rechaza duplicado de email insensible a mayúsculas
    await assert.rejects(
      () => c.query("INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ('u4', ' UNO@TALLER.LOCAL ', 'x', 'operador', TRUE)"),
      (err) => err.code === '23505'
    );
  });

  // Idempotencia
  assert.equal((await migrate(TEST_DB)).length, 0);
});
