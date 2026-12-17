// HU25 a HU30: contratos de consultas, reglas de cálculo, permisos y exportación PDF.
require('./helpers/env');
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/api');

let admin;
let operator;
let today;
const q = (sql, params) => h.pool.query(sql, params);

// Inserta una orden con renglones [{ product, qty, price }] y fecha de registro explícita.
// Para órdenes en producción/completado/entregado registra también su afectación respaldada.
const insertOrder = async ({ number, customer, status, created, delivery, lines, history = 1 }) => {
  const total = lines.reduce((acc, l) => acc + l.qty * l.price, 0);
  const res = await q(`
    INSERT INTO orders (order_number, id_customer, creation_date, delivery_date, status, total_budgeted)
    VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_order
  `, [number, customer, created, delivery, status, total.toFixed(2)]);
  const id = res.rows[0].id_order;
  const inProduction = ['en_produccion', 'completado', 'entregado'].includes(status);
  for (const l of lines) {
    const op = await q('INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal) VALUES ($1, $2, $3, $4, $5) RETURNING id_order_product',
      [id, l.product, l.qty, l.price, (l.qty * l.price).toFixed(2)]);
    if (inProduction) {
      await q(`
        INSERT INTO order_stock_lines (id_order_product, id_order, id_product, demand_qty, backed_qty, pending_qty, delivered_qty)
        VALUES ($1, $2, $3, $4, $4, 0, $5)
      `, [op.rows[0].id_order_product, id, l.product, l.qty, status === 'entregado' ? l.qty : 0]);
    }
  }
  for (let i = 0; i < history; i += 1) {
    await q('INSERT INTO order_status_history (id_order, previous_status, new_status, notes) VALUES ($1, NULL, $2, $3)', [id, status, `h${i}`]);
  }
  return id;
};

const addDays = (iso, days) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const get = (report, user, query) => h.request('GET', `/api/reports/${report}`, { user, query });
const pdf = (report, user, query) => h.request('GET', `/api/reports/${report}/pdf`, { user, query });
const pageCount = (buffer) => (buffer.toString('latin1').match(/\/Type \/Page\b/g) || []).length;

let ids;

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_informes');
  operator = await h.createUser('operador', 'operador_informes');
  today = (await q("SELECT to_char(CURRENT_DATE, 'YYYY-MM-DD') AS d")).rows[0].d;

  const c1 = await h.createCustomer('Gráfica Ñandú', 'Pérez');
  const c2 = await h.createCustomer('Distribuidora Sur');
  const pBanner = await h.createProduct({ name: 'Banner Roll-Up', unit: 'unid.', price: 35000, stock: 2, minimum: 2 });
  const pFolleto = await h.createProduct({ name: 'Folletos A5 x500', unit: 'pack', price: 24000, stock: -3, minimum: 1 });
  const pVinilo = await h.createProduct({ name: 'Vinilo 100% microperforado', unit: 'm2', price: 28000, stock: 0, minimum: 5 });
  const pViejo = await h.createProduct({ name: 'Talonario discontinuado', unit: 'unid.', price: 12000, stock: 0, minimum: 3, active: false });
  // Insumo con el mismo id que un producto: identidad compuesta tipo + id
  await q("INSERT INTO supplies (id_supply, name, unit_of_measurement, current_stock, minimum_stock, is_active) VALUES ($1, 'Tinta magenta', 'ml', 50, 50, TRUE)", [pBanner]);
  await q("SELECT setval(pg_get_serial_sequence('supplies', 'id_supply'), (SELECT MAX(id_supply) FROM supplies))");
  await q("INSERT INTO supplies (name, unit_of_measurement, current_stock, minimum_stock, is_active) VALUES ('Papel inactivo', 'hojas', 0, 10, FALSE)");

  const day = addDays(today, -40);
  ids = {
    c1, c2, pBanner, pFolleto, pVinilo, pViejo, day,
    overdue: await insertOrder({ number: 'ORD-90001', customer: c1, status: 'en_produccion', created: `${day} 10:00`, delivery: addDays(today, -2), lines: [{ product: pBanner, qty: 2, price: 35000 }], history: 3 }),
    readyPast: await insertOrder({ number: 'ORD-90002', customer: c2, status: 'completado', created: `${day} 23:59:59`, delivery: addDays(today, -1), lines: [{ product: pFolleto, qty: 1, price: 24000 }, { product: pBanner, qty: 1, price: 30000 }] }),
    dueToday: await insertOrder({ number: 'ORD-90003', customer: c1, status: 'pendiente', created: `${addDays(day, 1)} 00:00:00`, delivery: today, lines: [{ product: pViejo, qty: 3, price: 12000 }] }),
    cancelled: await insertOrder({ number: 'ORD-90004', customer: c2, status: 'cancelado', created: `${day} 12:00`, delivery: addDays(today, 5), lines: [{ product: pBanner, qty: 5, price: 35000 }] }),
    noCustomer: await insertOrder({ number: 'ORD-90005', customer: null, status: 'entregado', created: `${day} 09:00`, delivery: addDays(today, -10), lines: [{ product: pVinilo, qty: 1.5, price: 28000 }] })
  };
});
after(() => h.stop());

describe('Permisos y validación común', () => {
  test('Matriz de roles para JSON y PDF; 401 sin sesión; 400 por tipo inválido', async () => {
    const period = { from: ids.day, to: today };
    const matrix = {
      orders: [200, 200], 'critical-stock': [200, 200], 'stock-movements': [200, 200], budgets: [403, 200], 'requested-products': [403, 200]
    };
    for (const [report, [opStatus, adminStatus]] of Object.entries(matrix)) {
      for (const fn of [get, pdf]) {
        assert.equal((await fn(report, null, period)).status, 401, `${report} sin sesión`);
        const asOperator = await fn(report, operator, period);
        assert.equal(asOperator.status === 409 ? 200 : asOperator.status, opStatus, `${report} operador`);
        const asAdmin = await fn(report, admin, period);
        assert.equal(asAdmin.status === 409 ? 200 : asAdmin.status, adminStatus, `${report} admin`);
      }
    }
    assert.equal((await get('facturacion', admin, period)).status, 400);
    assert.equal((await pdf('../orders', admin, period)).status, 404);
    assert.equal((await pdf('constructor', admin, period)).status, 400);
  });

  test('Fechas obligatorias, reales y ordenadas; ids y enumeraciones válidas', async () => {
    const bad = [
      [{ to: today }, 'from'],
      [{ from: today }, 'to'],
      [{ from: '2026-02-30', to: today }, 'from'],
      [{ from: '05/11/2026', to: today }, 'from'],
      [{ from: today, to: addDays(today, -1) }, 'from'],
      [{ from: ids.day, to: today, status: 'archivado' }, 'status'],
      [{ from: ids.day, to: today, customer: 'abc' }, 'customer'],
      [{ from: ids.day, to: today, customer: '999999' }, 'customer'],
      [{ from: ids.day, to: today, situation: 'perdidos' }, 'situation'],
      [{ from: ids.day, to: today, page: '0' }, 'page']
    ];
    for (const [query, field] of bad) {
      const res = await get('orders', operator, query);
      assert.equal(res.status, 400, JSON.stringify(query));
      assert.equal(res.body.field, field, JSON.stringify(query));
      if (field === 'page') continue; // el PDF ignora la paginación de pantalla
      const resPdf = await pdf('orders', operator, query);
      assert.equal(resPdf.status, 400, `PDF ${JSON.stringify(query)}`);
      assert.match(resPdf.headers.get('content-type'), /json/);
    }
    assert.equal((await get('stock-movements', operator, { from: ids.day, to: today, type: 'robo' })).status, 400);
    assert.equal((await get('critical-stock', operator, { name: 'x'.repeat(101) })).status, 400);
  });
});

describe('HU25 - Seguimiento de pedidos', () => {
  test('Situaciones, resumen superpuesto, orden y fallback de cliente', async () => {
    const res = await get('orders', operator, { from: ids.day, to: today });
    assert.equal(res.status, 200);
    const b = res.body;
    assert.deepEqual(b.rows.map(r => r.order_number), ['ORD-90005', 'ORD-90001', 'ORD-90002', 'ORD-90003', 'ORD-90004']);
    assert.deepEqual(b.summary, { total: 5, overdue: 1, due_today: 1, ready: 1, blocked_ready: 0 });
    const ready = b.rows.find(r => r.order_number === 'ORD-90002');
    assert.equal(ready.is_overdue, false);
    assert.equal(ready.is_pickup_overdue, true);
    assert.equal(b.rows.find(r => r.order_number === 'ORD-90005').customer_name, 'Cliente no registrado');
    assert.equal(b.rows.find(r => r.order_number === 'ORD-90001').days_late, 2);
    for (const key of ['rows', 'total', 'pagination', 'summary', 'filters', 'filter_labels', 'generated_at']) assert.ok(key in b, key);
    const overdue = await get('orders', operator, { from: ids.day, to: today, situation: 'overdue' });
    assert.deepEqual(overdue.body.rows.map(r => r.order_number), ['ORD-90001']);
    const filtered = await get('orders', operator, { from: ids.day, to: today, customer: String(ids.c1), status: 'pendiente' });
    assert.deepEqual(filtered.body.rows.map(r => r.order_number), ['ORD-90003']);
  });

  test('Rango de un día inclusivo hasta el final del día', async () => {
    const res = await get('orders', operator, { from: ids.day, to: ids.day });
    assert.deepEqual(res.body.rows.map(r => r.order_number).sort(), ['ORD-90001', 'ORD-90002', 'ORD-90004', 'ORD-90005']);
    const next = await get('orders', operator, { from: addDays(ids.day, 1), to: addDays(ids.day, 1) });
    assert.deepEqual(next.body.rows.map(r => r.order_number), ['ORD-90003']);
    const byDelivery = await get('orders', operator, { from: today, to: today, date_type: 'delivery' });
    assert.deepEqual(byDelivery.body.rows.map(r => r.order_number), ['ORD-90003']);
  });

  test('Paginación de 10 con resumen constante y PDF con el conjunto completo', async () => {
    const from = addDays(today, -80);
    const to = addDays(today, -60);
    for (let i = 0; i < 23; i += 1) {
      await insertOrder({ number: `ORD-8${String(i).padStart(4, '0')}`, customer: ids.c2, status: 'en_diseno', created: `${addDays(from, 1)} 08:00`, delivery: addDays(today, -1 - (i % 3)), lines: [{ product: ids.pBanner, qty: 1, price: 100 }] });
    }
    const pages = [];
    for (const page of [1, 2, 3]) pages.push((await get('orders', operator, { from, to, page: String(page) })).body);
    assert.deepEqual(pages.map(p => p.rows.length), [10, 10, 3]);
    assert.ok(pages.every(p => p.total === 23 && p.summary.overdue === 23 && p.pagination.total_pages === 3));
    const all = pages.flatMap(p => p.rows.map(r => r.id_order));
    assert.equal(new Set(all).size, 23);
    const clamped = await get('orders', operator, { from, to, page: '99' });
    assert.equal(clamped.body.pagination.page, 3);
    const file = await pdf('orders', operator, { from, to });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('x-report-rows'), '23');
    assert.match(file.headers.get('content-disposition'), /jyf-seguimiento-pedidos-\d{4}-\d{2}-\d{2}\.pdf/);
  });
});

describe('HU26 - Stock crítico', () => {
  test('Igualdad con el mínimo, negativos, agotados, inactivos excluidos e identidad compuesta', async () => {
    const res = await get('critical-stock', operator, {});
    assert.equal(res.status, 200);
    const rows = res.body.rows;
    assert.deepEqual(rows.map(r => r.item_key), [
      `product-${ids.pFolleto}`, `product-${ids.pVinilo}`, `product-${ids.pBanner}`, `supply-${ids.pBanner}`
    ]);
    assert.deepEqual(rows.map(r => r.classification), ['faltante', 'agotado', 'critico', 'critico']);
    assert.equal(rows[0].difference, '4.00');
    assert.equal(rows[2].difference, '0.00');
    assert.deepEqual(
      { p: res.body.summary.products, s: res.body.summary.supplies, t: res.body.total },
      { p: 3, s: 1, t: 4 }
    );
    const supplies = await get('critical-stock', operator, { type: 'supply' });
    assert.deepEqual(supplies.body.rows.map(r => r.name), ['Tinta magenta']);
    const literal = await get('critical-stock', operator, { name: '100%' });
    assert.deepEqual(literal.body.rows.map(r => r.name), ['Vinilo 100% microperforado']);
    const none = await get('critical-stock', operator, { name: 'inexistente' });
    assert.equal(none.body.total, 0);
    assert.equal(none.body.empty, true);
    assert.equal((await pdf('critical-stock', operator, { name: 'inexistente' })).status, 409);
  });
});

describe('HU27 - Presupuestos por período', () => {
  test('Seis estados con ceros, totales desde cabecera y cancelados aparte', async () => {
    const res = await get('budgets', admin, { from: ids.day, to: addDays(ids.day, 1) });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.rows.map(r => [r.status, r.orders_count, r.amount]), [
      ['pendiente', 1, '36000.00'], ['en_diseno', 0, '0.00'], ['en_produccion', 1, '70000.00'],
      ['completado', 1, '54000.00'], ['entregado', 1, '42000.00'], ['cancelado', 1, '175000.00']
    ]);
    const s = res.body.summary;
    assert.equal(s.active_count, 4);
    assert.equal(s.active_amount, '202000.00');
    assert.equal(s.active_average, '50500.00');
    assert.equal(s.cancelled_count, 1);
    assert.equal(s.cancelled_amount, '175000.00');
    const empty = await get('budgets', admin, { from: '2001-01-01', to: '2001-01-31' });
    assert.equal(empty.body.empty, true);
    assert.equal(empty.body.summary.active_average, '0.00');
    assert.equal(empty.body.rows.length, 6);
    assert.equal((await pdf('budgets', admin, { from: '2001-01-01', to: '2001-01-31' })).status, 409);
  });
});

describe('HU28 - Productos solicitados', () => {
  test('Subtotales históricos, cancelados excluidos, inactivos conservados y orden con desempate', async () => {
    const res = await get('requested-products', admin, { from: ids.day, to: addDays(ids.day, 1) });
    assert.equal(res.status, 200);
    const rows = res.body.rows;
    assert.deepEqual(rows.map(r => [r.name, r.total_quantity, r.orders_count, r.total_amount]), [
      ['Banner Roll-Up', '3.00', 2, '100000.00'],
      ['Vinilo 100% microperforado', '1.50', 1, '42000.00'],
      ['Talonario discontinuado', '3.00', 1, '36000.00'],
      ['Folletos A5 x500', '1.00', 1, '24000.00']
    ]);
    assert.equal(rows[2].is_active, false);
    assert.equal(res.body.summary.total_amount, '202000.00');
    assert.equal(res.body.summary.distinct_orders, 4);
    const byQty = await get('requested-products', admin, { from: ids.day, to: addDays(ids.day, 1), sort: 'quantity' });
    assert.deepEqual(byQty.body.rows.map(r => r.name), ['Banner Roll-Up', 'Talonario discontinuado', 'Vinilo 100% microperforado', 'Folletos A5 x500']);
    const one = await get('requested-products', admin, { from: ids.day, to: addDays(ids.day, 1), product: String(ids.pViejo) });
    assert.equal(one.body.total, 1);
  });
});

describe('HU29 - Movimientos de stock', () => {
  test('Tipos nuevos, faltantes de usuario/orden/motivo, conteo cero, inactivos y variación neta', async () => {
    const longReason = `Remito ${'muy largo '.repeat(120)}fin`;
    await q(`INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, reason, id_order, created_by, created_at)
             VALUES ($1, 'carga', 5, 0, 5, $2, NULL, $3, now() - interval '3 minutes'),
                    ($1, 'ajuste', 0, 5, 5, NULL, NULL, NULL, now() - interval '2 minutes'),
                    ($4, 'liberacion', 2, -2, 0, 'Faltante liberado', $5, $3, now() - interval '1 minute'),
                    ($4, 'consumo', -3, 0, -3, 'Pase a producción', $5, $3, now() - interval '1 minute')`,
    [ids.pViejo, longReason, admin.id_user, ids.pFolleto, ids.cancelled]);
    await q(`INSERT INTO product_stock_movements (id_product, movement_type, quantity, previous_stock, new_stock, allocated_qty, reason, created_by)
             VALUES ($1, 'cobertura', 0, -3, -3, 1, 'Cobertura', $2)`, [ids.pFolleto, operator.id_user]);
    const res = await get('stock-movements', operator, { from: today, to: today });
    assert.equal(res.status, 200);
    const rows = res.body.rows;
    assert.equal(rows.length, 5);
    assert.equal(rows[0].movement_type, 'cobertura');
    assert.equal(rows[0].allocated_qty, '1.00');
    const [consumo, liberacion] = rows.filter(r => r.movement_type === 'consumo' || r.movement_type === 'liberacion');
    assert.ok(consumo && liberacion);
    const zero = rows.find(r => r.movement_type === 'ajuste');
    assert.equal(zero.quantity, '0.00');
    assert.equal(zero.user_name, 'Sistema / sin usuario registrado');
    assert.equal(zero.order_number, 'Sin orden asociada');
    assert.equal(zero.reason, 'Sin motivo informado');
    assert.equal(zero.product_active, false);
    assert.equal(res.body.summary.net_variation, null);
    assert.equal(res.body.summary.distinct_products, 2);
    const one = await get('stock-movements', operator, { from: today, to: today, product: String(ids.pViejo) });
    assert.equal(one.body.summary.net_variation, '5.00');
    const none = await get('stock-movements', operator, { from: today, to: today, user: 'none' });
    assert.deepEqual(none.body.rows.map(r => r.movement_type), ['ajuste']);
    const file = await pdf('stock-movements', operator, { from: today, to: today });
    assert.equal(file.status, 200);
    assert.ok(file.buffer.subarray(0, 5).toString() === '%PDF-');
  });
});

describe('HU30 - Exportación PDF', () => {
  test('PDF multipágina con nombres extensos y acentos, cabeceras y conjunto completo', async () => {
    const from = addDays(today, -200);
    const to = addDays(today, -190);
    const longName = `Ñandú Gráfica Señalética Pérez ${'Extensísimo '.repeat(6)}`.slice(0, 100);
    const cust = await h.createCustomer(longName, `Güemes ${'Apellidodemasiadolargosinespacios'.repeat(3)}`.slice(0, 100));
    for (let i = 0; i < 60; i += 1) {
      await insertOrder({ number: `ORD-7${String(i).padStart(4, '0')}`, customer: cust, status: 'completado', created: `${from} 10:00`, delivery: addDays(today, -5), lines: [{ product: ids.pBanner, qty: 1, price: 1 }] });
    }
    const file = await pdf('orders', operator, { from, to });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'application/pdf');
    assert.equal(file.headers.get('x-report-rows'), '60');
    assert.ok(pageCount(file.buffer) >= 3, `páginas: ${pageCount(file.buffer)}`);
    assert.equal(file.buffer.subarray(0, 5).toString(), '%PDF-');
  });

  test('Filtros inválidos y sin filas no devuelven un PDF', async () => {
    const empty = await pdf('orders', operator, { from: '2001-01-01', to: '2001-01-02' });
    assert.equal(empty.status, 409);
    assert.equal(empty.body.code, 'REPORT_EMPTY');
    assert.match(empty.headers.get('content-type'), /json/);
  });

  test('La consulta no modifica datos de negocio', async () => {
    const before = (await q('SELECT (SELECT COUNT(*) FROM orders) o, (SELECT COUNT(*) FROM product_stock_movements) m, (SELECT SUM(current_stock) FROM products) s')).rows[0];
    for (const report of ['orders', 'critical-stock', 'stock-movements', 'budgets', 'requested-products']) {
      await get(report, admin, { from: ids.day, to: today });
      await pdf(report, admin, { from: ids.day, to: today });
    }
    const afterRes = (await q('SELECT (SELECT COUNT(*) FROM orders) o, (SELECT COUNT(*) FROM product_stock_movements) m, (SELECT SUM(current_stock) FROM products) s')).rows[0];
    assert.deepEqual(afterRes, before);
  });
});
