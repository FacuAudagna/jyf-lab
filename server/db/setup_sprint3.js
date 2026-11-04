require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('./pool');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Iniciando migración de Sprint 3 (BUG-S3-01)...');
    await client.query('BEGIN');

    // Tabla relacional de insumos por pedido con costo unitario congelado
    await client.query(`
      CREATE TABLE IF NOT EXISTS order_supplies (
        id_order_supply SERIAL PRIMARY KEY,
        id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
        id_supply INT NOT NULL REFERENCES supplies(id_supply),
        quantity DECIMAL(10,2) NOT NULL CHECK (quantity > 0),
        unit_cost_applied DECIMAL(10,2) NOT NULL CHECK (unit_cost_applied >= 0)
      );
    `);

    await client.query('COMMIT');
    console.log('Migración de Sprint 3 completada exitosamente.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error durante la migración de Sprint 3:', err);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
}

migrate();
