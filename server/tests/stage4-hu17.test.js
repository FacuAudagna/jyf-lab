// Etapa 4 · HU17 A: Mi perfil con correo/rol/vigencia de solo lectura, edición de username
// y cambio de contraseña para ambos roles, validación compartida en servidor y manejo de cuentas inactivas.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const h = require('./helpers/api');

let admin, operator, extraUser;

const setStrongPassword = async (idUser, plain) => {
  const hash = await bcrypt.hash(plain, 4);
  await h.pool.query('UPDATE users SET password_hash = $1 WHERE id_user = $2', [hash, idUser]);
};

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_s4');
  operator = await h.createUser('operador', 'operador_s4');
  extraUser = await h.createUser('operador', 'extra_s4');
  await setStrongPassword(admin.id_user, 'AdminInit123');
  await setStrongPassword(operator.id_user, 'OperInit123');
  await setStrongPassword(extraUser.id_user, 'ExtraInit123');
});

after(async () => { await h.stop(); });

test('HU17 A: perfil propio para ambos roles, protección de rol/email/vigencia y duplicados de username', async () => {
  // GET /api/auth/me devuelve metadatos de solo lectura
  const meOp = await h.request('GET', '/api/auth/me', { user: operator });
  assert.equal(meOp.status, 200);
  assert.equal(meOp.body.user.email, operator.email);
  assert.equal(meOp.body.user.role, 'operador');
  assert.equal(meOp.body.user.is_active, true);
  assert.ok(meOp.body.user.created_at);

  // Operador intenta modificar su rol, correo, estado e id_user: solo se acepta username
  const updOp = await h.request('PUT', '/api/auth/profile', {
    user: operator,
    body: {
      username: '  Operador   Renombrado  ',
      role: 'admin',
      email: 'otro@hack.local',
      is_active: false,
      id_user: admin.id_user
    }
  });
  assert.equal(updOp.status, 200, JSON.stringify(updOp.body));
  assert.equal(updOp.body.user.username, 'Operador Renombrado');
  assert.equal(updOp.body.user.role, 'operador');
  assert.equal(updOp.body.user.email, operator.email);
  assert.equal(updOp.body.user.is_active, true);

  // Admin no fue afectado
  const meAdmin = (await h.request('GET', '/api/auth/me', { user: admin })).body.user;
  assert.equal(meAdmin.username, 'admin_s4');

  // Admin también puede editar su propio username
  const updAdmin = await h.request('PUT', '/api/auth/profile', {
    user: admin,
    body: { username: 'Admin Renombrado' }
  });
  assert.equal(updAdmin.status, 200);
  assert.equal(updAdmin.body.user.username, 'Admin Renombrado');

  // Duplicado insensible a mayúsculas rechazado con 409
  const dup = await h.request('PUT', '/api/auth/profile', {
    user: extraUser,
    body: { username: 'operador renombrado' }
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.code, 'USERNAME_ALREADY_EXISTS');

  // Vacío rechazado con 400
  const empty = await h.request('PUT', '/api/auth/profile', {
    user: extraUser,
    body: { username: '   ' }
  });
  assert.equal(empty.status, 400);
});

test('HU17 A: cambio de clave devuelve 400 (no 401) ante clave incorrecta, valida política, invalida reset_token y actualiza login', async () => {
  // Sembrar un reset_token activo previo en el operador
  await h.pool.query(
    "UPDATE users SET reset_token = 'tok-previo-s4', reset_token_expires = NOW() + INTERVAL '1 hour' WHERE id_user = $1",
    [operator.id_user]
  );

  // Clave actual incorrecta -> 400 (NO 401 para no disparar expulsión por interceptor)
  const wrongCurrent = await h.request('PUT', '/api/auth/password', {
    user: operator,
    body: { current_password: 'WrongPassword1', new_password: 'NuevaClave123', confirm_password: 'NuevaClave123' }
  });
  assert.equal(wrongCurrent.status, 400);
  assert.equal(wrongCurrent.body.code, 'INVALID_CURRENT_PASSWORD');

  // Confirmación distinta -> 400
  const mismatch = await h.request('PUT', '/api/auth/password', {
    user: operator,
    body: { current_password: 'OperInit123', new_password: 'NuevaClave123', confirm_password: 'OtraClave123' }
  });
  assert.equal(mismatch.status, 400);
  assert.equal(mismatch.body.code, 'PASSWORD_MISMATCH');

  // Clave débil -> 400
  for (const weak of ['corta1A', 'sinmayuscula1', 'SINMINUSCULA1', 'SinNumerosAa']) {
    const w = await h.request('PUT', '/api/auth/password', {
      user: operator,
      body: { current_password: 'OperInit123', new_password: weak, confirm_password: weak }
    });
    assert.equal(w.status, 400, `Esperaba 400 para clave débil "${weak}"`);
    assert.equal(w.body.code, 'WEAK_PASSWORD');
  }

  // Misma clave actual -> 400
  const same = await h.request('PUT', '/api/auth/password', {
    user: operator,
    body: { current_password: 'OperInit123', new_password: 'OperInit123', confirm_password: 'OperInit123' }
  });
  assert.equal(same.status, 400);
  assert.equal(same.body.code, 'SAME_PASSWORD');

  // Cambio válido -> 200
  const ok = await h.request('PUT', '/api/auth/password', {
    user: operator,
    body: { current_password: 'OperInit123', new_password: 'OperNueva456', confirm_password: 'OperNueva456' }
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));

  // El enlace de recuperación anterior quedó invalidado
  const oldReset = await h.request('POST', '/api/auth/reset-password', {
    body: { token: 'tok-previo-s4', newPassword: 'OtraClave789' }
  });
  assert.equal(oldReset.status, 400);

  // Login con clave vieja rechazado (401); login con clave nueva exitoso (200) usando nombre de usuario
  const badLogin = await h.request('POST', '/api/auth/login', {
    body: { username: 'Operador Renombrado', password: 'OperInit123' }
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await h.request('POST', '/api/auth/login', {
    body: { username: 'operador renombrado', password: 'OperNueva456' }
  });
  assert.equal(goodLogin.status, 200);
  assert.equal(goodLogin.body.user.username, 'Operador Renombrado');

  // También funciona para admin
  const okAdmin = await h.request('PUT', '/api/auth/password', {
    user: admin,
    body: { current_password: 'AdminInit123', new_password: 'AdminNueva789', confirm_password: 'AdminNueva789' }
  });
  assert.equal(okAdmin.status, 200);
  assert.equal((await h.request('POST', '/api/auth/login', {
    body: { username: 'Admin Renombrado', password: 'AdminNueva789' }
  })).status, 200);
});

test('HU17 A: validación compartida en registro y recuperación por olvido + bloqueo de cuenta desactivada', async () => {
  // Registro con clave débil rechazado en servidor (400)
  const weakReg = await h.request('POST', '/api/auth/register', {
    body: { username: 'nuevo_debil', email: 'debil@prueba.local', password: 'debil' }
  });
  assert.equal(weakReg.status, 400);
  assert.equal(weakReg.body.code, 'WEAK_PASSWORD');

  // Recuperación por olvido: token válido + clave débil -> 400 sin consumir el token
  await h.pool.query(
    "UPDATE users SET reset_token = 'tok-valido-s4', reset_token_expires = NOW() + INTERVAL '1 hour' WHERE id_user = $1",
    [extraUser.id_user]
  );
  const weakReset = await h.request('POST', '/api/auth/reset-password', {
    body: { token: 'tok-valido-s4', newPassword: 'solo_minusculas' }
  });
  assert.equal(weakReset.status, 400);
  assert.equal(weakReset.body.code, 'WEAK_PASSWORD');

  // Mismo token con clave válida -> 200 y login con la nueva clave usando username
  const validReset = await h.request('POST', '/api/auth/reset-password', {
    body: { token: 'tok-valido-s4', newPassword: 'Recuperada123' }
  });
  assert.equal(validReset.status, 200);
  assert.equal((await h.request('POST', '/api/auth/login', {
    body: { username: extraUser.username, password: 'Recuperada123' }
  })).status, 200);

  // Desactivar cuenta separada: revoca sesión inmediatamente (401) e impide login (403)
  await h.pool.query('UPDATE users SET is_active = FALSE WHERE id_user = $1', [extraUser.id_user]);
  assert.equal((await h.request('GET', '/api/auth/me', { user: extraUser })).status, 401);
  assert.equal((await h.request('PUT', '/api/auth/profile', { user: extraUser, body: { username: 'Otro' } })).status, 401);
  assert.equal((await h.request('PUT', '/api/auth/password', {
    user: extraUser,
    body: { current_password: 'Recuperada123', new_password: 'OtraClave123', confirm_password: 'OtraClave123' }
  })).status, 401);
  assert.equal((await h.request('POST', '/api/auth/login', {
    body: { username: extraUser.username, password: 'Recuperada123' }
  })).status, 403);
});
