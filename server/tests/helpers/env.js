// Debe requerirse ANTES que cualquier módulo que use la base (pool, app).
// Toma credenciales de server/.env pero fuerza una base de prueba inequívoca y un secreto JWT de prueba.
const path = require('path');
const dotenv = require('dotenv');

const envFile = path.resolve(__dirname, '../../.env');
const fileVars = dotenv.config({ path: envFile, quiet: true }).parsed || {};

const WORKING_DB = fileVars.DB_NAME;
const TEST_DB = process.env.TEST_DB_NAME || 'jyf_lab_test';

// Guarda: las pruebas destructivas nunca se ejecutan sobre la base de uso normal
const assertTestDatabase = (name) => {
  if (!/_test$/.test(name)) {
    throw new Error(`Base de prueba rechazada: "${name}" debe terminar en _test.`);
  }
  if (WORKING_DB && name === WORKING_DB) {
    throw new Error(`Base de prueba rechazada: "${name}" es la base configurada para uso normal.`);
  }
};

assertTestDatabase(TEST_DB);
// Evita que una DATABASE_URL exportada en el entorno apunte las pruebas a una base en la nube
process.env.DATABASE_URL = '';
process.env.DATABASE_URL_UNPOOLED = '';
process.env.DB_SSL = 'false';
process.env.DB_NAME = TEST_DB;
process.env.JWT_SECRET = 'jwt-secret-solo-para-pruebas-automatizadas';
process.env.NODE_ENV = 'test';
// Sin credenciales SMTP: ninguna prueba puede enviar correos reales
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';

module.exports = { TEST_DB, WORKING_DB, assertTestDatabase };
