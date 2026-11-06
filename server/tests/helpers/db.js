// Preparación de bases de prueba: creación, esquema desde schema.sql y migraciones.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { assertTestDatabase } = require('./env');
const { runMigrations } = require('../../db/migrate');

const SCHEMA_FILE = path.resolve(__dirname, '../../../schema.sql');
const OLD_SCHEMA_FILE = path.resolve(__dirname, '../fixtures/schema-sprint4.sql');

const connectionFor = (database) => ({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  database,
  options: '-c timezone=America/Argentina/Buenos_Aires'
});

const ensureDatabase = async (name) => {
  assertTestDatabase(name);
  const admin = new Client(connectionFor('postgres'));
  await admin.connect();
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (exists.rows.length === 0) {
      await admin.query(`CREATE DATABASE "${name.replace(/"/g, '')}"`);
    }
  } finally {
    await admin.end();
  }
};

// Recrea el esquema public de una base de prueba a partir del archivo indicado
const recreateSchema = async (name, schemaFile = SCHEMA_FILE) => {
  assertTestDatabase(name);
  await ensureDatabase(name);
  const client = new Client(connectionFor(name));
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE');
    await client.query('CREATE SCHEMA public');
    await client.query(fs.readFileSync(schemaFile, 'utf8'));
  } finally {
    await client.end();
  }
};

const withClient = async (name, fn) => {
  assertTestDatabase(name);
  const client = new Client(connectionFor(name));
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
};

const migrate = (name) => withClient(name, (client) => runMigrations(client));

module.exports = { ensureDatabase, recreateSchema, withClient, migrate, SCHEMA_FILE, OLD_SCHEMA_FILE, connectionFor };
