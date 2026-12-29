// Inicialización idempotente para bases PostgreSQL en la nube (Neon, Railway, Supabase).
// - Si la base está vacía (no existe la tabla users), aplica schema.sql.
// - Luego ejecuta todas las migraciones versionadas pendientes (server/db/migrations).
// Nunca borra datos existentes.
//
// Uso desde la raíz o server/:
//   DATABASE_URL="postgresql://..." npm --prefix server run db:init
//   (en Neon, usar preferentemente la cadena de conexión directa / unpooled)

const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
if (process.env.DATABASE_URL_UNPOOLED && !process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
}

const pool = require('./pool');
const { runMigrations } = require('./migrate');

const SCHEMA_FILE = path.resolve(__dirname, '../../schema.sql');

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
    console.log(`Inicializando base de datos: ${describeTarget()}`);

    const check = await client.query(`
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'users'
      ) AS has_schema
    `);

    if (!check.rows[0].has_schema) {
      console.log('Esquema base no detectado. Aplicando schema.sql...');
      const sql = fs.readFileSync(SCHEMA_FILE, 'utf8');
      await client.query(sql);
      console.log('schema.sql aplicado correctamente.');
    } else {
      console.log('Esquema base ya existente (se conserva intacto).');
    }

    const applied = await runMigrations(client, { log: console.log });
    for (const { id, result } of applied) {
      if (result) console.log(`${id}:`, JSON.stringify(result));
    }
    console.log(applied.length ? 'Inicialización y migraciones completadas.' : 'Base lista, sin migraciones pendientes.');
  } catch (err) {
    console.error('Error durante la inicialización:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
})();
