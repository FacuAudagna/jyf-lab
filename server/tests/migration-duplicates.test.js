// C4: órdenes anteriores con renglones repetidos del mismo producto (precios históricos distintos).
// Se migran (001 + 002), se concilian por renglón desde la API y continúan su ciclo sin duplicar existencias.
const { TEST_DB } = require('./helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { recreateSchema, withClient, migrate, OLD_SCHEMA_FILE } = require('./helpers/db');

let h;

const seed = (client) => client.query(`
  INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ('legacy_admin', 'legacy@prueba.local', 'x', 'admin', TRUE);
  INSERT INTO customers (name) VALUES ('Cliente Histórico');
  INSERT INTO products (name, unit_of_measurement, price, current_stock, minimum_stock) VALUES ('Banner histórico', 'unid.', 130, 10, 1);
  -- ORD-1: En Producción con dos renglones del mismo producto y precios distintos
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00001', 1, '2026-09-10', 'en_produccion', 560);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (1, 1, 2, 100, 200), (1, 1, 3, 120, 360);
  -- ORD-2: Pendiente con renglones repetidos
  INSERT INTO orders (order_number, id_customer, delivery_date, status, total_budgeted) VALUES ('ORD-00002', 1, '2026-09-11', 'pendiente', 910);
  INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (2, 1, 3, 130, 390), (2, 1, 4, 130, 520);
`);

const commercial = () => withClient(TEST_DB, (c) => c.query(
  'SELECT id_order_product, quantity, unit_price_applied, subtotal FROM order_products ORDER BY id_order_product'
).then(r => r.rows));

before(async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, seed);
});
after(async () => { if (h) await h.stop(); });

test('Duplicados: migración idempotente, conciliación por renglón y ciclo completo', async () => {
  const before = await commercial();
  const first = await migrate(TEST_DB);
  assert.deepEqual(first.map(m => m.id), [
    '001_stock_allocation',
    '002_stock_delivery_and_operation_scope',
    '003_fix_delivered_cycle',
    '004_order_supplies_consumption',
    '005_customers_active_and_email_index',
    '006_users_optional_email'
  ]);
  assert.deepEqual(first[0].result.review.sort(), ['ORD-00001', 'ORD-00002']);
  assert.equal((await migrate(TEST_DB)).length, 0);
  assert.deepEqual(await commercial(), before);

  h = require('./helpers/api');
  await h.start({ fresh: false });
  const admin = await h.createUser('admin', 'admin_duplicados');
  const operator = await h.createUser('operador', 'operador_duplicados');

  const detail = (await h.request('GET', '/api/orders/1', { user: admin })).body;
  assert.equal(detail.items.length, 2);
  const [l1, l2] = detail.items;
  const denied = await h.request('POST', '/api/orders/1/stock-reconciliation', {
    user: operator, body: { lines: [{ id_order_product: l1.id_order_product, backed_qty: 2, balance_reflects: false }] }
  });
  assert.equal(denied.status, 403);

  const ok = await h.request('POST', '/api/orders/1/stock-reconciliation', {
    user: admin,
    body: {
      lines: [
        { id_order_product: l1.id_order_product, backed_qty: 2, balance_reflects: false },
        { id_order_product: l2.id_order_product, backed_qty: 3, balance_reflects: false }
      ],
      notes: 'Verificado en depósito (prueba)'
    }
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(await h.balance(1), 5);
  assert.equal((await h.advance(operator, 1, 'completado')).status, 200);
  assert.equal((await h.advance(operator, 1, 'entregado')).status, 200);
  assert.equal(await h.balance(1), 5);

  // Orden Pendiente con duplicados: conciliar sin unidades y producir por renglón
  const d2 = (await h.request('GET', '/api/orders/2', { user: admin })).body;
  const ok2 = await h.request('POST', '/api/orders/2/stock-reconciliation', {
    user: admin,
    body: { lines: d2.items.map(it => ({ id_order_product: it.id_order_product, conserved_qty: 0, balance_reflects: true })) }
  });
  assert.equal(ok2.status, 200, JSON.stringify(ok2.body));
  await h.advance(operator, 2, 'en_diseno');
  const warn = await h.advance(operator, 2, 'en_produccion');
  assert.equal(warn.status, 409);
  // El disponible (5) se reparte entre los renglones sin contarse dos veces
  assert.deepEqual(warn.body.stock_check.map(s => s.missing), [0, 2]);
  assert.equal((await h.advance(operator, 2, 'en_produccion', { allow_negative_stock: true })).status, 200);
  assert.equal(await h.balance(1), -2);
  const lines = await h.orderLines(2);
  assert.deepEqual(lines.map(l => [l.backed, l.pending]), [[3, 0], [2, 2]]);
  assert.deepEqual(await commercial(), before);
});
