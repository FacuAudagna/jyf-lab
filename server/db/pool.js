const { Pool } = require('pg');
require('dotenv').config();

// La zona horaria de la sesión se fija explícitamente para que CURRENT_DATE, CURRENT_TIMESTAMP
// y los períodos de los informes usen el día del taller, sin depender del host ni del servidor.
const TIMEZONE = 'America/Argentina/Buenos_Aires';

const buildPoolConfig = () => {
  const max = Number(process.env.DB_POOL_MAX) || (process.env.VERCEL ? 5 : 10);
  const connectionString = process.env.DATABASE_URL;

  if (connectionString) {
    const disableSsl =
      process.env.DB_SSL === 'false' ||
      /sslmode=disable/i.test(connectionString);

    return {
      connectionString,
      ssl: disableSsl ? false : { rejectUnauthorized: false },
      options: `-c timezone=${TIMEZONE}`,
      max,
    };
  }

  return {
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    options: `-c timezone=${TIMEZONE}`,
    max,
  };
};

const pool = new Pool(buildPoolConfig());

module.exports = pool;
module.exports.TIMEZONE = TIMEZONE;
module.exports.buildPoolConfig = buildPoolConfig;
