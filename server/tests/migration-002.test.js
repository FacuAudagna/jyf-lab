// Migración 002 sobre una base que ya tenía aplicada la 001 (estado de la base de trabajo).
const { TEST_DB } = require('./helpers/env');
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { recreateSchema, withClient, migrate, OLD_SCHEMA_FILE } = require('./helpers/db');
const migration001 = require('../db/migrations/001_stock_allocation');

before(async () => {
  await recreateSchema(TEST_DB, OLD_SCHEMA_FILE);
  await withClient(TEST_DB, async (c) => {
    await c.query(`
      INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ('u', 'u@prueba.local', 'x', 'admin', TRUE);
      INSERT INTO customers (name) VALUES ('Cliente');
      INSERT INTO products (name, price, current_stock) VALUES ('Banner', 100, 6), ('Folleto', 50, 8);
      -- Orden entregada y luego retrocedida a Completado: sus unidades siguen con el cliente
      INSERT INTO orders (order_number, id_customer, delivery_date, status) VALUES ('ORD-00001', 1, '2026-09-10', 'completado');
      INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (1, 1, 4, 100, 400);
      INSERT INTO order_status_history (id_order, previous_status, new_status) VALUES
        (1, NULL, 'pendiente'), (1, 'pendiente', 'en_diseno'), (1, 'en_diseno', 'en_produccion'),
        (1, 'en_produccion', 'completado'), (1, 'completado', 'entregado'), (1, 'entregado', 'completado');
      INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, id_order)
      VALUES (1, 'consumo', -4, 10, 6, 1);
      -- Orden en producción nunca entregada
      INSERT INTO orders (order_number, id_customer, delivery_date, status) VALUES ('ORD-00002', 1, '2026-09-11', 'completado');
      INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES (2, 2, 2, 50, 100);
      INSERT INTO order_status_history (id_order, previous_status, new_status) VALUES
        (2, NULL, 'pendiente'), (2, 'pendiente', 'en_diseno'), (2, 'en_diseno', 'en_produccion'), (2, 'en_produccion', 'completado');
      INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, id_order)
      VALUES (2, 'consumo', -2, 10, 8, 2);
    `);
    // Aplicar solo la 001, como quedó la base de trabajo el 05/11/2026
    await c.query('BEGIN');
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(100) PRIMARY KEY, description TEXT, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
    await migration001.up(c);
    await c.query("INSERT INTO schema_migrations (id, description) VALUES ('001_stock_allocation', 'x')");
    await c.query('COMMIT');
  });
});

test('La 002 se aplica sobre la 001, marca unidades entregadas y es idempotente', async () => {
  const before = await withClient(TEST_DB, (c) => c.query('SELECT SUM(current_stock) s, (SELECT COUNT(*) FROM product_stock_movements) m FROM products').then(r => r.rows[0]));
  const applied = await migrate(TEST_DB);
  assert.deepEqual(applied.map(a => a.id), [
    '002_stock_delivery_and_operation_scope',
    '003_fix_delivered_cycle',
    '004_order_supplies_consumption',
    '005_customers_active_and_email_index',
    '006_users_optional_email'
  ]);
  assert.equal(applied[0].result.lines_marked_delivered, 1);
  assert.equal(applied[1].result.lines_corrected, 0);
  assert.equal((await migrate(TEST_DB)).length, 0);
  await withClient(TEST_DB, async (c) => {
    const lines = await c.query('SELECT id_order, backed_qty::float b, delivered_qty::float d FROM order_stock_lines ORDER BY id_order');
    assert.deepEqual(lines.rows, [{ id_order: 1, b: 4, d: 4 }, { id_order: 2, b: 2, d: 0 }]);
    const after = await c.query('SELECT SUM(current_stock) s, (SELECT COUNT(*) FROM product_stock_movements) m FROM products');
    assert.deepEqual(after.rows[0], before);
  });
});
