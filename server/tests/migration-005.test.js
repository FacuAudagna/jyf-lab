// Migración 005: vigencia lógica de clientes, updated_at y detección de emails duplicados preexistentes
// sin borrar ni fusionar registros.
const { TEST_DB } = require('./helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recreateSchema, withClient, migrate, OLD_SCHEMA_FILE } = require('./helpers/db');

test('Migración 005: detecta duplicados preexistentes de email sin borrar ni fusionar datos', async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, (c) => c.query(`
    INSERT INTO customers (name, last_name, email, phone, preferences)
    VALUES ('Ana Uno', 'López', 'Ana@Taller.local', '351-111', '{"tipo":"particular"}'),
           ('Ana Dos', 'Pérez', 'ana@taller.local', '351-222', '{"tipo":"corporativo"}'),
           ('Sin Correo', '', NULL, '351-333', '{}')
  `));

  const applied = await migrate(TEST_DB);
  const m005 = applied.find(m => m.id === '005_customers_active_and_email_index');
  assert.ok(m005, 'Debe aplicarse la migración 005');
  assert.equal(m005.result.existing_customers, 3);
  assert.equal(m005.result.normalized_email_index_created, false);
  assert.equal(m005.result.duplicate_emails.length, 1);
  assert.equal(m005.result.duplicate_emails[0].normalized_email, 'ana@taller.local');
  assert.deepEqual(m005.result.duplicate_emails[0].customer_ids, [1, 2]);

  // Ningún cliente fue borrado ni fusionado y todos conservan is_active = TRUE y sus preferences
  await withClient(TEST_DB, async (c) => {
    const rows = (await c.query('SELECT id_customer, name, email, is_active, preferences FROM customers ORDER BY id_customer')).rows;
    assert.equal(rows.length, 3);
    assert.equal(rows.every(r => r.is_active === true), true);
    assert.deepEqual(rows[0].preferences, { tipo: 'particular' });
    assert.deepEqual(rows[1].preferences, { tipo: 'corporativo' });
  });

  // Idempotencia
  assert.equal((await migrate(TEST_DB)).length, 0);
});

test('Migración 005: sin duplicados preexistentes crea el índice único normalizado idx_customers_email_lower', async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, (c) => c.query(`
    INSERT INTO customers (name, email, phone)
    VALUES ('Cliente A', 'a@taller.local', '351-100'),
           ('Cliente B', NULL, '351-100')
  `));

  const applied = await migrate(TEST_DB);
  const m005 = applied.find(m => m.id === '005_customers_active_and_email_index');
  assert.ok(m005);
  assert.equal(m005.result.normalized_email_index_created, true);
  assert.deepEqual(m005.result.duplicate_emails, []);

  // El índice rechaza duplicados normalizados a nivel DB
  await withClient(TEST_DB, async (c) => {
    await assert.rejects(
      () => c.query("INSERT INTO customers (name, email, phone) VALUES ('Dup', ' A@TALLER.LOCAL ', '351-999')"),
      (err) => err.code === '23505'
    );
  });
});
