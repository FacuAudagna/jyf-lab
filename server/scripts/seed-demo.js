// Base de demostración aislada para revisar la interfaz, los informes y los PDF.
// RECREA el esquema de la base indicada: nunca se ejecuta sobre la base de trabajo de server/.env.
//
// Uso (desde server/):  node scripts/seed-demo.js            -> base jyf_lab_demo
//                       DEMO_DB_NAME=otra_demo node scripts/seed-demo.js
// Cuentas creadas (solo en esa base): admin@demo.local / operador@demo.local, clave "demo1234".
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const fileVars = dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true }).parsed || {};
const DEMO_DB = process.env.DEMO_DB_NAME || 'jyf_lab_demo';
if (!/_(demo|test)$/.test(DEMO_DB) || DEMO_DB === fileVars.DB_NAME) {
  console.error(`Base rechazada: "${DEMO_DB}" debe terminar en _demo o _test y no puede ser la base de trabajo.`);
  process.exit(1);
}
process.env.DB_NAME = DEMO_DB;
process.env.JWT_SECRET = process.env.JWT_SECRET || fileVars.JWT_SECRET || 'demo-secret';

const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const conn = (database) => ({
  user: process.env.DB_USER, host: process.env.DB_HOST, password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT, database, options: '-c timezone=America/Argentina/Buenos_Aires'
});

const recreate = async () => {
  const admin = new Client(conn('postgres'));
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [DEMO_DB]);
  if (exists.rows.length === 0) await admin.query(`CREATE DATABASE "${DEMO_DB}"`);
  await admin.end();
  const c = new Client(conn(DEMO_DB));
  await c.connect();
  await c.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await c.query(fs.readFileSync(path.resolve(__dirname, '../../schema.sql'), 'utf8'));
  await c.end();
};

const main = async () => {
  await recreate();
  const pool = require('../db/pool');
  const app = require('../app');
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const q = (sql, params) => pool.query(sql, params);

  const hash = bcrypt.hashSync('demo1234', 10);
  const mkUser = async (username, email, role) => {
    const r = await q(`INSERT INTO users (username, email, password_hash, role, is_verified) VALUES ($1, $2, $3, $4, TRUE) RETURNING id_user`, [username, email, hash, role]);
    return { id: r.rows[0].id_user, token: jwt.sign({ id: r.rows[0].id_user, email, role }, process.env.JWT_SECRET, { expiresIn: '1h' }) };
  };
  const admin = await mkUser('Administrador Demo', 'admin@demo.local', 'admin');
  const operator = await mkUser('Operadora Demo', 'operador@demo.local', 'operador');

  const call = async (user, method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { Cookie: `token=${user.token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (res.status >= 400) throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(data)}`);
    return data;
  };

  const customers = [];
  for (const [name, last, phone] of [
    ['Estudio Creativo', '', '+54 9 351 456-7890'], ['GraficArte S.R.L.', '', '+54 9 351 765-4321'],
    ['Mariana', 'Gómez Ñañez', '+54 9 351 234-5678'], ['Imprenta Central', '', '+54 9 351 890-1234'],
    ['Distribuidora Sur', '', '+54 9 351 987-6543'],
    ['Asociación Cooperadora de la Escuela Técnica N.º 4 «José Hernández»', 'Sección Señalética y Comunicación Institucional', '+54 9 351 111-2222']
  ]) {
    customers.push((await q('INSERT INTO customers (name, last_name, phone) VALUES ($1, $2, $3) RETURNING id_customer', [name, last, phone])).rows[0].id_customer);
  }

  const products = {};
  for (const [key, name, unit, price, stock, min] of [
    ['banner', 'Banner Roll-Up 0.85x2.00m', 'unid.', 35000, 10, 2],
    ['tarjetas', 'Tarjetas Personales x 1000', 'pack', 18500, 12, 3],
    ['folletos', 'Folletos A5 Full Color x500', 'pack', 24000, 4, 2],
    ['talonarios', 'Talonarios AFIP A5 Duplicado', 'unid.', 12000, 15, 5],
    ['vinilo', 'Vinilo Microperforado m2', 'm2', 28000, 20, 5],
    ['cuadernos', 'Cuadernos Corporativos A5 x 50', 'pack', 45000, 3, 2]
  ]) {
    const r = await call(admin, 'POST', '/api/products', { name, unit_of_measurement: unit, price, current_stock: stock, minimum_stock: min });
    products[key] = r.product.id_product;
  }
  for (const [name, unit, stock, min] of [
    ['Papel ilustración 150g', 'hojas', 0, 50], ['Tinta magenta', 'ml', 50, 50], ['Tinta cian', 'ml', 400, 100],
    ['Lona frontlit 440g', 'm2', 12, 20], ['Vinilo blanco brillo', 'm2', 80, 10]
  ]) {
    await q('INSERT INTO supplies (name, unit_of_measurement, current_stock, minimum_stock, unit_cost) VALUES ($1, $2, $3, $4, 100)', [name, unit, stock, min]);
  }

  const newOrder = async (user, customer, items, delivery) =>
    (await call(user, 'POST', '/api/orders', { id_customer: customer, delivery_date: delivery, items, confirm_past_date: true })).order.id_order;
  const lines = async (id) => (await call(admin, 'GET', `/api/orders/${id}`)).items;
  const to = async (user, id, status, extra = {}) => call(user, 'PATCH', `/api/orders/${id}/status`, { next_status: status, ...extra });
  const go = async (user, id, target, extra = {}) => {
    const flow = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado'];
    for (let i = 1; i <= flow.indexOf(target); i += 1) await to(user, id, flow[i], extra);
  };
  const today = (await q("SELECT to_char(CURRENT_DATE, 'YYYY-MM-DD') d")).rows[0].d;
  const day = (offset) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };

  // 1. Recuperación parcial: 3 devueltas, 1 no utilizable
  const parcial = await newOrder(operator, customers[0], [{ id_product: products.banner, quantity: 4 }], day(5));
  await go(operator, parcial, 'en_produccion');
  let l = await lines(parcial);
  await call(operator, 'POST', `/api/orders/${parcial}/cancel`, {
    cancellation_reason: 'El cliente suspendió el evento institucional.',
    treatment: [{ id_order_product: l[0].id_order_product, return_qty: 3, conserve_qty: 0, discard_qty: 1 }]
  });

  // 2. Trabajo conservado y reactivación
  const conservada = await newOrder(operator, customers[1], [{ id_product: products.talonarios, quantity: 5 }], day(7));
  await go(operator, conservada, 'en_produccion');
  l = await lines(conservada);
  await call(operator, 'POST', `/api/orders/${conservada}/revert`, {
    target_status: 'en_diseno', reason: 'Cambio del logo pedido por el cliente.',
    treatment: [{ id_order_product: l[0].id_order_product, return_qty: 0, conserve_qty: 3, discard_qty: 2 }]
  });

  // 3. Faltante: saldo 4, demanda 6 -> completado con entrega bloqueada
  const faltante = await newOrder(operator, customers[2], [{ id_product: products.folletos, quantity: 6 }], day(1));
  await go(operator, faltante, 'completado', { allow_negative_stock: true });

  // 4. Faltante regularizado por una carga y entregado
  const regularizada = await newOrder(operator, customers[3], [{ id_product: products.cuadernos, quantity: 4 }], day(-3));
  await go(operator, regularizada, 'completado', { allow_negative_stock: true });
  await call(admin, 'PATCH', `/api/products/${products.cuadernos}/stock`, { add_quantity: 2, reason: 'Remito 0001-00004521 Distribuidora Gráfica' });
  await to(operator, regularizada, 'entregado');

  // 5. Varias órdenes para paginación y situaciones (atrasadas, vencen hoy, listas)
  const statuses = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado'];
  for (let i = 0; i < 18; i += 1) {
    const id = await newOrder(i % 2 ? operator : admin, customers[i % customers.length],
      [{ id_product: products.vinilo, quantity: 1 + (i % 3) }, { id_product: products.tarjetas, quantity: 1 }], day(-6 + i));
    const target = statuses[i % statuses.length];
    if (target !== 'pendiente') await go(i % 2 ? operator : admin, id, target, { allow_negative_stock: true });
  }

  // 6. Cancelada antes de producir
  const sinAfectar = await newOrder(operator, customers[4], [{ id_product: products.tarjetas, quantity: 2 }], day(10));
  await call(operator, 'POST', `/api/orders/${sinAfectar}/cancel`, { cancellation_reason: '' });

  // 7. Conteo de unidades libres y conteo verificado sin diferencias
  await call(admin, 'PATCH', `/api/products/${products.vinilo}/stock`, { counted_free: 3, reason: 'Conteo de fin de mes: 2 m2 dañados por humedad.' });
  // 10 libres: las 3 conservadas para la orden no se cuentan -> conteo verificado sin diferencias
  await call(admin, 'PATCH', `/api/products/${products.talonarios}/stock`, { counted_free: 10 });

  // 8. Orden con datos anteriores a la corrección (simula una migrada en revisión)
  const legado = await newOrder(admin, customers[1], [{ id_product: products.tarjetas, quantity: 2 }], day(-1));
  await q(`UPDATE orders SET status = 'en_produccion', stock_review_required = TRUE,
           stock_review_note = 'Migración 001 (corrección de stock): requiere conciliación (sin movimientos registrados para el producto ${products.tarjetas}).'
           WHERE id_order = $1`, [legado]);
  await q(`INSERT INTO order_stock_events (id_order, event_type, quantity, notes) VALUES ($1, 'revision', 0, 'Migración 001: requiere conciliación.')`, [legado]);

  // Distribuir fechas de registro dentro del mes para los informes por período
  await q(`UPDATE orders SET creation_date = date_trunc('month', CURRENT_DATE) + ((id_order % 20) * INTERVAL '1 day') + INTERVAL '10 hours'
           WHERE date_trunc('month', CURRENT_DATE) + ((id_order % 20) * INTERVAL '1 day') <= CURRENT_DATE`);
  // Un producto discontinuado con historia
  await call(admin, 'PATCH', `/api/products/${products.cuadernos}/status`, { is_active: false });

  const counts = (await q(`SELECT (SELECT COUNT(*) FROM orders) o, (SELECT COUNT(*) FROM product_stock_movements) m`)).rows[0];
  console.log(`Base ${DEMO_DB} lista: ${counts.o} órdenes, ${counts.m} movimientos.`);
  console.log('Cuentas: admin@demo.local / operador@demo.local (clave demo1234).');
  server.close();
  await pool.end();
};

main().catch((err) => { console.error(err); process.exit(1); });
