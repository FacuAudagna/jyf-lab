const { Pool } = require('pg');
require('dotenv').config();

// La zona horaria de la sesión se fija explícitamente para que CURRENT_DATE, CURRENT_TIMESTAMP
// y los períodos de los informes usen el día del taller, sin depender del host ni del servidor.
const TIMEZONE = 'America/Argentina/Buenos_Aires';

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  options: `-c timezone=${TIMEZONE}`,
});

module.exports = pool;
module.exports.TIMEZONE = TIMEZONE;
