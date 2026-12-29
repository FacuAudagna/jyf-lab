// C5: reactivación directa Cancelado -> Completado no hereda la entrega del ciclo anterior.
const { TEST_DB } = require('./helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { recreateSchema, withClient, migrate, OLD_SCHEMA_FILE } = require('./helpers/db');
const m001 = require('../db/migrations/001_stock_allocation');
const m002 = require('../db/migrations/002_stock_delivery_and_operation_scope');

let h;

// Historial: ciclo 1 entregado (En Producción -> Completado -> Entregado -> Completado), cancelación y
// reactivación directa en Completado. Saldo 6; consumo -4, reintegro +4, consumo -4.
const seed = (c) => c.query(`
  INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ('u', 'u@prueba.local', 'x', 'admin', TRUE);
  INSERT INTO customers (name) VALUES ('Cliente');
  INSERT INTO products (name, price, current_stock) VALUES ('Banner', 100, 6), ('Folleto', 50, 8);

  -- ORD-1: ciclo nuevo en Completado, nunca entregado en ese ciclo (el caso C5)
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00001', 1, '2026-09-10', 'completado', 400);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (1, 1, 4, 100, 400);
  INSERT INTO order_status_history (id_order, previous_status, new_status) VALUES
    (1, NULL, 'pendiente'), (1, 'pendiente', 'en_diseno'), (1, 'en_diseno', 'en_produccion'),
    (1, 'en_produccion', 'completado'), (1, 'completado', 'entregado'), (1, 'entregado', 'completado'),
    (1, 'completado', 'cancelado'), (1, 'cancelado', 'completado');
  INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, id_order) VALUES
    (1, 'consumo', -4, 10, 6, 1), (1, 'reintegro', 4, 6, 10, 1), (1, 'consumo', -4, 10, 6, 1);

  -- ORD-2: igual que ORD-1 pero entregada de nuevo en el ciclo reactivado (entrega legítima)
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00002', 1, '2026-09-11', 'entregado', 100);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (2, 2, 2, 50, 100);
  INSERT INTO order_status_history (id_order, previous_status, new_status) VALUES
    (2, NULL, 'pendiente'), (2, 'pendiente', 'en_diseno'), (2, 'en_diseno', 'en_produccion'), (2, 'en_produccion', 'completado'),
    (2, 'completado', 'entregado'), (2, 'entregado', 'completado'), (2, 'completado', 'cancelado'),
    (2, 'cancelado', 'completado'), (2, 'completado', 'entregado');
  INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, id_order) VALUES
    (2, 'consumo', -2, 10, 8, 2), (2, 'reintegro', 2, 8, 10, 2), (2, 'consumo', -2, 10, 8, 2);
`);

const lines = (c) => c.query(
  'SELECT id_order, backed_qty::float b, delivered_qty::float d FROM order_stock_lines ORDER BY id_order'
).then(r => r.rows);

before(async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, seed);
});
after(async () => { if (h) await h.stop(); });

test('Una base ya migrada con la 002 anterior se corrige con la 003 sin tocar saldos ni entregas legítimas', async () => {
  // Reproduce el estado de la base de trabajo: 001 y 002 aplicadas (la 002 con la regla anterior marcaba ORD-1)
  await withClient(TEST_DB, async (c) => {
    await c.query('BEGIN');
    await c.query('CREATE TABLE schema_migrations (id VARCHAR(100) PRIMARY KEY, description TEXT, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
    await m001.up(c);
    await m002.up(c);
    await c.query("INSERT INTO schema_migrations (id, description) VALUES ('001_stock_allocation', 'x'), ('002_stock_delivery_and_operation_scope', 'x')");
    // Estado erróneo de la 002 anterior: ORD-1 heredó la entrega del ciclo previo
    await c.query('UPDATE order_stock_lines SET delivered_qty = backed_qty WHERE id_order = 1');
    await c.query('COMMIT');
  });
  const before = await withClient(TEST_DB, async (c) => ({
    lines: await lines(c),
    stock: (await c.query('SELECT json_agg(current_stock ORDER BY id_product) s FROM products')).rows[0].s,
    movements: (await c.query('SELECT COUNT(*)::int n FROM product_stock_movements')).rows[0].n,
    commercial: (await c.query('SELECT json_agg(op ORDER BY id_order_product) j FROM order_products op')).rows[0].j,
    history: (await c.query('SELECT COUNT(*)::int n FROM order_status_history')).rows[0].n,
    events: (await c.query('SELECT COUNT(*)::int n FROM order_stock_events')).rows[0].n
  }));
  assert.deepEqual(before.lines, [{ id_order: 1, b: 4, d: 4 }, { id_order: 2, b: 2, d: 2 }]);

  const applied = await migrate(TEST_DB);
  assert.deepEqual(applied.map(a => a.id), [
    '003_fix_delivered_cycle',
    '004_order_supplies_consumption',
    '005_customers_active_and_email_index',
    '006_users_optional_email'
  ]);
  assert.deepEqual(applied[0].result, { lines_corrected: 1, orders: ['ORD-00001'] });
  assert.equal((await migrate(TEST_DB)).length, 0);

  await withClient(TEST_DB, async (c) => {
    assert.deepEqual(await lines(c), [{ id_order: 1, b: 4, d: 0 }, { id_order: 2, b: 2, d: 2 }]);
    const stock = (await c.query('SELECT json_agg(current_stock ORDER BY id_product) s FROM products')).rows[0].s;
    assert.deepEqual(stock, before.stock);
    assert.equal((await c.query('SELECT COUNT(*)::int n FROM product_stock_movements')).rows[0].n, before.movements);
    assert.deepEqual((await c.query('SELECT json_agg(op ORDER BY id_order_product) j FROM order_products op')).rows[0].j, before.commercial);
    assert.equal((await c.query('SELECT COUNT(*)::int n FROM order_status_history')).rows[0].n, before.history);
    assert.equal((await c.query('SELECT COUNT(*)::int n FROM order_stock_events')).rows[0].n, before.events);
  });
});

test('Cancelar el ciclo nuevo no exige devolución declarada; una nueva entrega vuelve a exigirla', async () => {
  h = require('./helpers/api');
  await h.start({ fresh: false });
  const operator = await h.createUser('operador', 'operador_c5');
  const cancel = (id, body) => h.request('POST', `/api/orders/${id}/cancel`, { user: operator, body: { cancellation_reason: 'Prueba C5', ...body } });
  const l1 = (await h.orderLines(1))[0];
  const treatment = [{ id_order_product: l1.id_order_product, return_qty: 4, conserve_qty: 0, discard_qty: 0 }];

  const ok = await cancel(1, { treatment });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(await h.balance(1), 10);
  const declared = await h.pool.query("SELECT COUNT(*)::int n FROM order_stock_events WHERE id_order = 1 AND event_type = 'devolucion_declarada'");
  assert.equal(declared.rows[0].n, 0);

  // La entrega legítima del ciclo vigente (ORD-2) sigue exigiendo la confirmación
  await h.request('POST', '/api/orders/2/revert', { user: operator, body: { target_status: 'completado' } });
  const l2 = (await h.orderLines(2))[0];
  const rejected = await cancel(2, { treatment: [{ id_order_product: l2.id_order_product, return_qty: 2, conserve_qty: 0, discard_qty: 0 }] });
  assert.equal(rejected.body.code, 'WORKSHOP_CONTROL_REQUIRED');
});

test('Conciliación pendiente con el mismo historial: el ciclo nuevo no queda como entregado', async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, async (c) => {
    await seed(c);
    // Sin evidencia fiable de consumo para ORD-1: queda en revisión
    await c.query('DELETE FROM product_stock_movements WHERE id_order = 1');
    await c.query("UPDATE products SET current_stock = 10 WHERE id_product = 1");
  });
  assert.deepEqual((await migrate(TEST_DB)).map(a => a.id), [
    '001_stock_allocation',
    '002_stock_delivery_and_operation_scope',
    '003_fix_delivered_cycle',
    '004_order_supplies_consumption',
    '005_customers_active_and_email_index',
    '006_users_optional_email'
  ]);
  const admin = await h.createUser('admin', 'admin_c5');
  const operator = await h.createUser('operador', 'operador_c5b');
  const detail = (await h.request('GET', '/api/orders/1', { user: admin })).body;
  assert.equal(detail.stock_review_required, true);
  const ok = await h.request('POST', '/api/orders/1/stock-reconciliation', {
    user: admin, body: { lines: [{ id_order_product: detail.items[0].id_order_product, backed_qty: 4, balance_reflects: false }] }
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(await h.balance(1), 6);
  const line = (await h.request('GET', '/api/orders/1', { user: admin })).body.items[0];
  assert.equal(Number(line.delivered_qty), 0);
  const cancelled = await h.request('POST', '/api/orders/1/cancel', {
    user: operator,
    body: { treatment: [{ id_order_product: line.id_order_product, return_qty: 4, conserve_qty: 0, discard_qty: 0 }] }
  });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.equal(await h.balance(1), 10);
  // La orden entregada en el ciclo vigente (ORD-2, reconstruida por la migración) conserva su entrega
  const d2 = (await h.request('GET', '/api/orders/2', { user: admin })).body;
  assert.equal(d2.stock_review_required, false);
  assert.equal(Number(d2.items[0].delivered_qty), 2);
});
