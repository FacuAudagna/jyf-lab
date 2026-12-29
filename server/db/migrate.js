// Ejecuta las migraciones versionadas pendientes (server/db/migrations) en una transacción.
// Es idempotente: cada migración se registra en schema_migrations y no vuelve a ejecutarse.
//
// Uso:  node db/migrate.js            (desde server/, con la base de server/.env)
//       DB_NAME=otra_base node db/migrate.js

const path = require('path');

const MIGRATIONS = [
  require('./migrations/001_stock_allocation'),
  require('./migrations/002_stock_delivery_and_operation_scope'),
  require('./migrations/003_fix_delivered_cycle'),
  require('./migrations/004_order_supplies_consumption'),
  require('./migrations/005_customers_active_and_email_index'),
  require('./migrations/006_users_optional_email')
];
const MIGRATION_LOCK_KEY = 240003;

const runMigrations = async (client, { log = () => {} } = {}) => {
  const applied = [];
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_KEY]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id VARCHAR(100) PRIMARY KEY,
        description TEXT,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    for (const migration of MIGRATIONS) {
      const done = await client.query('SELECT 1 FROM schema_migrations WHERE id = $1', [migration.id]);
      if (done.rows.length > 0) {
        log(`= ${migration.id} ya aplicada`);
        continue;
      }
      log(`+ aplicando ${migration.id}: ${migration.description}`);
      const result = await migration.up(client);
      await client.query('INSERT INTO schema_migrations (id, description) VALUES ($1, $2)', [migration.id, migration.description]);
      applied.push({ id: migration.id, result });
    }
    await client.query('COMMIT');
    return applied;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
};

module.exports = { runMigrations, MIGRATIONS };

if (require.main === module) {
  require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
  // Para migraciones en Neon/cloud conviene usar la conexión directa (sin pooler) si está definida
  if (process.env.DATABASE_URL_UNPOOLED && !process.env.DATABASE_URL) {
    process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
  }
  const pool = require('./pool');
  const describeTarget = () => {
    if (process.env.DATABASE_URL) {
      try {
        const parsed = new URL(process.env.DATABASE_URL);
        return `${parsed.hostname}${parsed.pathname}`;
      } catch {
        return 'DATABASE_URL';
      }
    }
    return process.env.DB_NAME || '(sin DB_NAME)';
  };
  (async () => {
    const client = await pool.connect();
    try {
      console.log(`Base de datos: ${describeTarget()}`);
      const applied = await runMigrations(client, { log: console.log });
      for (const { id, result } of applied) {
        if (result) console.log(`${id}:`, JSON.stringify(result));
      }
      console.log(applied.length ? 'Migraciones completadas.' : 'Sin migraciones pendientes.');
    } catch (err) {
      console.error('Error durante la migración (se revirtió la transacción):', err.message);
      process.exitCode = 1;
    } finally {
      client.release();
      await pool.end();
    }
  })();
}
