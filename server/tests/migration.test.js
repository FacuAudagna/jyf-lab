// Migración 001: base nueva desde schema.sql y base anterior (Sprint 4) migrada dos veces,
// con reconstrucción inequívoca, órdenes en revisión y conciliación por administrador.
const { TEST_DB } = require('./helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { recreateSchema, withClient, migrate, OLD_SCHEMA_FILE } = require('./helpers/db');

const NEW_DB = 'jyf_lab_schema_test';
let h;

const columns = (client, table) => client.query(`
  SELECT column_name, data_type, is_nullable FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = $1 ORDER BY column_name
`, [table]).then(r => r.rows);

const constraints = (client, table) => client.query(`
  SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
  WHERE conrelid = $1::regclass AND contype IN ('c', 'u') ORDER BY conname
`, [table]).then(r => r.rows);

// Datos tal como los dejaba el Sprint 4
const seedLegacy = (client) => client.query(`
  INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ('legacy_admin', 'legacy@prueba.local', 'x', 'admin', TRUE);
  INSERT INTO customers (name) VALUES ('Cliente Histórico');
  INSERT INTO products (name, unit_of_measurement, price, current_stock, minimum_stock)
  VALUES ('Banner histórico', 'unid.', 1000, 6, 1), ('Folleto histórico', 'pack', 500, 3, 1), ('Vinilo histórico', 'm2', 800, 9, 1);

  -- ORD-1: en producción con consumo registrado y saldo previo suficiente (reconstruible)
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00001', 1, '2026-09-10', 'en_produccion', 4000);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (1, 1, 4, 1000, 4000);
  INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, reason, id_order, created_by)
  VALUES (1, 'consumo', -4, 10, 6, 'Pase a producción', 1, 1);

  -- ORD-2: completado sin movimientos (situación incierta)
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00002', 1, '2026-09-11', 'completado', 1000);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (2, 2, 2, 500, 1000);

  -- ORD-3: consumo confirmado con faltante (saldo previo insuficiente: incierto)
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00003', 1, '2026-09-12', 'en_produccion', 4000);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (3, 3, 5, 800, 4000);
  INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, reason, id_order, created_by)
  VALUES (3, 'consumo', -5, 2, -3, 'Confirmado con faltante', 3, 1),
         (3, 'carga', 12, -3, 9, 'Remito', NULL, 1);

  -- ORD-4: cancelada con reintegro total del modelo anterior (sin efecto pendiente)
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted, cancellation_reason) VALUES ('ORD-00004', 1, '2026-09-13', 'cancelado', 2000, 'Cliente desistió');
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (4, 1, 2, 1000, 2000);
  INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, reason, id_order, created_by)
  VALUES (1, 'consumo', -2, 8, 6, 'Pase a producción', 4, 1), (1, 'reintegro', 2, 6, 8, 'Cancelación', 4, 1);

  -- ORD-5: pendiente sin movimientos
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00005', 1, '2026-09-14', 'pendiente', 500);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (5, 2, 1, 500, 500);
`);

const snapshot = (client) => client.query(`
  SELECT (SELECT json_agg(json_build_object('id', id_product, 'stock', current_stock) ORDER BY id_product) FROM products) AS products,
         (SELECT COUNT(*)::int FROM product_stock_movements) AS movements,
         (SELECT json_agg(json_build_object('n', order_number, 's', status, 't', total_budgeted) ORDER BY id_order) FROM orders) AS orders,
         (SELECT json_agg(json_build_object('o', id_order, 'q', quantity, 'p', unit_price_applied, 'st', subtotal) ORDER BY id_order_product) FROM order_products) AS lines
`).then(r => r.rows[0]);

before(async () => {
  // Base anterior: esquema del Sprint 4 + datos históricos
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, seedLegacy);
});

after(async () => {
  if (h) await h.stop();
});

test('La migración se aplica una vez, preserva datos y es idempotente', async () => {
  const before = await withClient(TEST_DB, snapshot);
  const first = await migrate(TEST_DB);
  assert.deepEqual(first.map(m => m.id), [
    '001_stock_allocation',
    '002_stock_delivery_and_operation_scope',
    '003_fix_delivered_cycle',
    '004_order_supplies_consumption',
    '005_customers_active_and_email_index',
    '006_users_optional_email'
  ]);
  assert.deepEqual(first[0].result.reconstructed, ['ORD-00001']);
  assert.deepEqual(first[0].result.review.sort(), ['ORD-00002', 'ORD-00003']);
  const afterFirst = await withClient(TEST_DB, snapshot);
  const second = await migrate(TEST_DB);
  assert.equal(second.length, 0);
  const afterSecond = await withClient(TEST_DB, snapshot);
  assert.deepEqual(afterFirst, before);
  assert.deepEqual(afterSecond, before);

  await withClient(TEST_DB, async (client) => {
    const legacy = await client.query('SELECT COUNT(*)::int AS n FROM product_stock_movements WHERE legacy = FALSE');
    assert.equal(legacy.rows[0].n, 0);
    const lines = await client.query('SELECT id_order, demand_qty::float d, backed_qty::float b, pending_qty::float p FROM order_stock_lines');
    assert.deepEqual(lines.rows, [{ id_order: 1, d: 4, b: 4, p: 0 }]);
    const events = await client.query("SELECT COUNT(*)::int AS n FROM order_stock_events WHERE event_type = 'revision'");
    assert.equal(events.rows[0].n, 2);
  });
});

test('Base nueva desde schema.sql equivale a la migrada y no tiene migraciones pendientes', async () => {
  await recreateSchema(NEW_DB);
  const pending = await migrate(NEW_DB);
  assert.equal(pending.length, 0);
  for (const table of ['users', 'customers', 'products', 'orders', 'order_supplies', 'product_stock_movements', 'order_stock_lines', 'order_stock_events', 'stock_operations']) {
    const fresh = await withClient(NEW_DB, (c) => columns(c, table));
    const migrated = await withClient(TEST_DB, (c) => columns(c, table));
    assert.deepEqual(fresh, migrated, `columnas de ${table}`);
  }
  for (const table of ['product_stock_movements', 'order_stock_lines']) {
    const fresh = await withClient(NEW_DB, (c) => constraints(c, table));
    const migrated = await withClient(TEST_DB, (c) => constraints(c, table));
    assert.deepEqual(fresh.map(x => x.def).sort(), migrated.map(x => x.def).sort(), `restricciones de ${table}`);
  }
});

test('La orden incierta no se entrega hasta conciliar; solo el administrador concilia', async () => {
  h = require('./helpers/api');
  await h.start({ fresh: false });
  const admin = await h.createUser('admin', 'admin_migracion');
  const operator = await h.createUser('operador', 'operador_migracion');

  const blocked = await h.advance(operator, 2, 'entregado');
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.code, 'ORDER_STOCK_UNRESOLVED');
  const cancelBlocked = await h.request('POST', '/api/orders/2/cancel', { user: operator, body: {} });
  assert.equal(cancelBlocked.status, 409);
  assert.equal(cancelBlocked.body.code, 'ORDER_STOCK_REVIEW_PENDING');

  const detail = await h.request('GET', '/api/orders/2', { user: operator });
  assert.equal(detail.body.stock_review_required, true);
  const line = detail.body.items[0];

  const denied = await h.request('POST', '/api/orders/2/stock-reconciliation', {
    user: operator, body: { lines: [{ id_order_product: line.id_order_product, backed_qty: 2, balance_reflects: true }] }
  });
  assert.equal(denied.status, 403);
  const invalid = await h.request('POST', '/api/orders/2/stock-reconciliation', {
    user: admin, body: { lines: [{ id_order_product: line.id_order_product, backed_qty: 3, balance_reflects: true }] }
  });
  assert.equal(invalid.status, 400);

  // El administrador verifica que 1 unidad está lista y 1 falta; el saldo no reflejaba la afectación
  const ok = await h.request('POST', '/api/orders/2/stock-reconciliation', {
    user: admin,
    body: { lines: [{ id_order_product: line.id_order_product, backed_qty: 1, balance_reflects: false }], notes: 'Verificado en depósito' }
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  // Saldo 3 - 2 = 1 libre: cubre automáticamente el pendiente de 1
  assert.equal(await h.balance(2), 1);
  const lines = await h.orderLines(2);
  assert.deepEqual([lines[0].backed, lines[0].pending], [2, 0]);
  assert.equal((await h.advance(operator, 2, 'entregado')).status, 200);
  const again = await h.request('POST', '/api/orders/2/stock-reconciliation', {
    user: admin, body: { lines: [{ id_order_product: line.id_order_product, backed_qty: 2, balance_reflects: true }] }
  });
  assert.equal(again.status, 409);
});
