// Servidor de la API en proceso y datos controlados para las pruebas.
const { TEST_DB } = require('./env');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { recreateSchema, migrate } = require('./db');
const pool = require('../../db/pool');
const app = require('../../app');

let server;
let baseUrl;

// fresh: recrea la base desde schema.sql. Con fresh=false usa la base tal como quedó preparada.
const start = async ({ fresh = true } = {}) => {
  if (fresh) {
    await recreateSchema(TEST_DB);
    await migrate(TEST_DB);
  }
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
};

const stop = async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
};

const passwordHash = bcrypt.hashSync('clave-de-prueba', 4);

const createUser = async (role, username = `${role}_${Math.random().toString(36).slice(2, 8)}`) => {
  const res = await pool.query(`
    INSERT INTO users (username, email, password_hash, role, is_active, is_verified)
    VALUES ($1, $2, $3, $4, TRUE, TRUE) RETURNING id_user, username, email, role
  `, [username, `${username}@prueba.local`, passwordHash, role]);
  const user = res.rows[0];
  user.token = jwt.sign({ id: user.id_user, email: user.email, role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return user;
};

// Solicitud HTTP real contra la API. Devuelve { status, body, headers, buffer }.
const request = async (method, path, { user, body, query } = {}) => {
  const url = new URL(path, baseUrl);
  if (query) {
    for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, v);
  }
  const headers = {};
  if (user) headers.Cookie = `token=${user.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const buffer = Buffer.from(await res.arrayBuffer());
  const type = res.headers.get('content-type') || '';
  let parsed = null;
  if (type.includes('application/json')) parsed = JSON.parse(buffer.toString('utf8'));
  return { status: res.status, body: parsed, headers: res.headers, buffer };
};

const createCustomer = async (name = 'Cliente de Prueba', lastName = '') => {
  const res = await pool.query(
    'INSERT INTO customers (name, last_name, phone) VALUES ($1, $2, $3) RETURNING id_customer',
    [name, lastName, '351-000000']
  );
  return res.rows[0].id_customer;
};

const createProduct = async ({ name = 'Producto', stock = 0, minimum = 0, unit = 'unid.', price = 1000, active = true } = {}) => {
  const res = await pool.query(`
    INSERT INTO products (name, unit_of_measurement, price, current_stock, minimum_stock, is_active)
    VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_product
  `, [name, unit, price, stock, minimum, active]);
  return res.rows[0].id_product;
};

const balance = async (idProduct) => {
  const res = await pool.query('SELECT current_stock FROM products WHERE id_product = $1', [idProduct]);
  return Number(res.rows[0].current_stock);
};

const orderLines = async (idOrder) => {
  const res = await pool.query(`
    SELECT op.id_order_product, op.id_product, op.quantity,
           COALESCE(sl.demand_qty, 0)::float AS demand, COALESCE(sl.backed_qty, 0)::float AS backed,
           COALESCE(sl.pending_qty, 0)::float AS pending, COALESCE(sl.conserved_qty, 0)::float AS conserved
    FROM order_products op LEFT JOIN order_stock_lines sl ON sl.id_order_product = op.id_order_product
    WHERE op.id_order = $1 ORDER BY op.id_order_product
  `, [idOrder]);
  return res.rows;
};

const movementCount = async (idProduct) => {
  const res = await pool.query('SELECT COUNT(*)::int AS n FROM product_stock_movements WHERE id_product = $1', [idProduct]);
  return res.rows[0].n;
};

const getOrder = async (idOrder) => (await pool.query('SELECT * FROM orders WHERE id_order = $1', [idOrder])).rows[0];

// Crea una orden por la API (fecha de entrega futura) y devuelve su id
const createOrder = async (user, idCustomer, items, deliveryDate = '2099-12-31') => {
  const res = await request('POST', '/api/orders', {
    user,
    body: { id_customer: idCustomer, delivery_date: deliveryDate, items }
  });
  if (res.status !== 201) throw new Error(`Alta de orden falló: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.order.id_order;
};

const advance = (user, idOrder, nextStatus, extra = {}) =>
  request('PATCH', `/api/orders/${idOrder}/status`, { user, body: { next_status: nextStatus, ...extra } });

// Lleva una orden Pendiente hasta el estado indicado (sin pasar por estados con stock salvo que se pida)
const advanceTo = async (user, idOrder, target, extra = {}) => {
  const flow = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado'];
  let current = (await getOrder(idOrder)).status;
  while (current !== target) {
    const next = flow[flow.indexOf(current) + 1];
    const res = await advance(user, idOrder, next, extra);
    if (res.status !== 200) return res;
    current = next;
  }
  return { status: 200 };
};

module.exports = {
  start, stop, request, createUser, createCustomer, createProduct, balance, orderLines,
  movementCount, getOrder, createOrder, advance, advanceTo, pool
};
