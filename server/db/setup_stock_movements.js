require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('./pool');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Creando tabla de movimientos de stock de productos...');
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS product_stock_movements (
        id_movement SERIAL PRIMARY KEY,
        id_product INT NOT NULL REFERENCES products(id_product),
        movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('alta', 'carga', 'ajuste', 'consumo', 'reintegro')),
        quantity DECIMAL(10,2) NOT NULL,
        previous_stock DECIMAL(10,2) NOT NULL,
        new_stock DECIMAL(10,2) NOT NULL,
        reason TEXT,
        id_order INT REFERENCES orders(id_order) ON DELETE SET NULL,
        created_by INT REFERENCES users(id_user),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_product_stock_movements_product
      ON product_stock_movements (id_product, created_at DESC);
    `);

    await client.query('COMMIT');
    console.log('Migración completada.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error durante la migración:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
