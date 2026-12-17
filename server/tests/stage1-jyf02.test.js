// Etapa 1 (JYF-02): coherencia entre Dashboard, HU25 y PDF para pedidos completados
// bloqueados, filtros incompatibles y unidad m2 en Insumos / HU26.
require('./helpers/env');
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/api');

let admin;
let operator;
let customer;
let today;

const q = (sql, params) => h.pool.query(sql, params);
const addDays = (iso, days) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_e1');
  operator = await h.createUser('operador', 'oper_e1');
  customer = await h.createCustomer('Cliente Etapa1');
  today = (await q("SELECT to_char(CURRENT_DATE, 'YYYY-MM-DD') AS d")).rows[0].d;
});
after(() => h.stop());

describe('Etapa 1 - JYF-02 coherencia Dashboard / HU25 / PDF', () => {
  test('Pedido 6 con 4 disponibles: completado bloqueado -> carga 2 -> listo -> entregado', async () => {
    const idProduct = await h.createProduct({ name: 'Banner E1', stock: 4, minimum: 2 });
    const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 6 }], today);
    await h.advanceTo(operator, idOrder, 'en_diseno');
    assert.equal((await h.advance(operator, idOrder, 'en_produccion', { allow_negative_stock: true })).status, 200);
    assert.equal((await h.advance(operator, idOrder, 'completado')).status, 200);
    assert.equal((await h.advance(operator, idOrder, 'entregado')).status, 409);

    // Con el pedido completado bloqueado: 0 listos, 1 bloqueado tanto en Dashboard como en HU25
    const dash1 = await h.request('GET', '/api/dashboard/summary', { user: operator });
    assert.equal(dash1.body.ready_orders.length, 0);
    assert.equal(dash1.body.blocked_ready_orders.length, 1);
    assert.equal(dash1.body.blocked_ready_orders[0].has_stock_shortage, true);
    assert.equal(dash1.body.blocked_ready_orders[0].stock_review_required, false);

    const hu25All1 = await h.request('GET', '/api/reports/orders', { user: operator, query: { from: today, to: today } });
    assert.equal(hu25All1.status, 200);
    assert.equal(hu25All1.body.rows.length, 1);
    assert.equal(hu25All1.body.rows[0].is_ready, false);
    assert.equal(hu25All1.body.rows[0].is_delivery_blocked, true);
    assert.equal(hu25All1.body.rows[0].has_stock_shortage, true);
    assert.equal(hu25All1.body.summary.ready, 0);
    assert.equal(hu25All1.body.summary.blocked_ready, 1);

    const hu25Ready1 = await h.request('GET', '/api/reports/orders', { user: operator, query: { from: today, to: today, situation: 'ready' } });
    assert.equal(hu25Ready1.body.rows.length, 0);
    assert.equal(hu25Ready1.body.empty, true);
    const pdfReady1 = await h.request('GET', '/api/reports/orders/pdf', { user: operator, query: { from: today, to: today, situation: 'ready' } });
    assert.equal(pdfReady1.status, 409);

    const pdfAll1 = await h.request('GET', '/api/reports/orders/pdf', { user: operator, query: { from: today, to: today } });
    assert.equal(pdfAll1.status, 200);
    assert.equal(pdfAll1.headers.get('x-report-rows'), '1');

    // Cargar 2 unidades: saldo 0 sin doble descuento -> listos pasa de 0 a 1
    assert.equal((await h.request('PATCH', `/api/products/${idProduct}/stock`, { user: admin, body: { add_quantity: 2 } })).status, 200);
    assert.equal(await h.balance(idProduct), 0);

    const dash2 = await h.request('GET', '/api/dashboard/summary', { user: operator });
    assert.equal(dash2.body.ready_orders.length, 1);
    assert.equal(dash2.body.blocked_ready_orders.length, 0);

    const hu25Ready2 = await h.request('GET', '/api/reports/orders', { user: operator, query: { from: today, to: today, situation: 'ready' } });
    assert.equal(hu25Ready2.body.rows.length, 1);
    assert.equal(hu25Ready2.body.rows[0].is_ready, true);
    assert.equal(hu25Ready2.body.summary.ready, 1);
    assert.equal(hu25Ready2.body.summary.blocked_ready, 0);

    const pdfReady2 = await h.request('GET', '/api/reports/orders/pdf', { user: operator, query: { from: today, to: today, situation: 'ready' } });
    assert.equal(pdfReady2.status, 200);
    assert.equal(pdfReady2.headers.get('x-report-rows'), '1');

    // Entregar: saldo sigue 0, listos vuelve a 0
    assert.equal((await h.advance(operator, idOrder, 'entregado')).status, 200);
    assert.equal(await h.balance(idProduct), 0);
    const dash3 = await h.request('GET', '/api/dashboard/summary', { user: operator });
    assert.equal(dash3.body.ready_orders.length, 0);
    const hu25All3 = await h.request('GET', '/api/reports/orders', { user: operator, query: { from: today, to: today } });
    assert.equal(hu25All3.body.summary.ready, 0);
  });

  test('Conciliación sin faltante, ambos bloqueos, múltiples renglones y dos órdenes con distinta cobertura', async () => {
    const pA = await h.createProduct({ name: 'Prod Multi A', stock: 3, minimum: 1 });
    const pB = await h.createProduct({ name: 'Prod Multi B', stock: 0, minimum: 1 });

    // Orden 1: 2 unidades de pA -> cubierta completamente (lista) con entrega pasada (retiro vencido, NO atraso de producción)
    const ordOkRes = await h.request('POST', '/api/orders', {
      user: operator,
      body: { id_customer: customer, delivery_date: addDays(today, -2), items: [{ id_product: pA, quantity: 2 }], confirm_past_date: true }
    });
    assert.equal(ordOkRes.status, 201);
    const ordOk = ordOkRes.body.order.id_order;
    await h.advanceTo(operator, ordOk, 'completado');

    // Orden 2: mismo producto pA (pide 2, queda 1 -> faltante 1) + pB (pide 1, faltante 1): múltiples renglones
    const ordMulti = await h.createOrder(operator, customer, [
      { id_product: pA, quantity: 2 },
      { id_product: pB, quantity: 1 }
    ], today);
    await h.advanceTo(operator, ordMulti, 'en_diseno');
    await h.advance(operator, ordMulti, 'en_produccion', { allow_negative_stock: true });
    await h.advance(operator, ordMulti, 'completado');

    // Orden 3: conciliación pendiente sin faltante
    const pC = await h.createProduct({ name: 'Prod Concil', stock: 5, minimum: 1 });
    const ordReviewOnly = await h.createOrder(operator, customer, [{ id_product: pC, quantity: 2 }], today);
    await h.advanceTo(operator, ordReviewOnly, 'completado');
    await q("UPDATE orders SET stock_review_required = TRUE, stock_review_note = 'Revisión prueba' WHERE id_order = $1", [ordReviewOnly]);

    // Orden 4: ambos bloqueos (faltante + conciliación pendiente) -> debe aparecer 1 sola fila con ambos flags
    const ordBoth = await h.createOrder(operator, customer, [{ id_product: pB, quantity: 2 }], today);
    await h.advanceTo(operator, ordBoth, 'en_diseno');
    await h.advance(operator, ordBoth, 'en_produccion', { allow_negative_stock: true });
    await h.advance(operator, ordBoth, 'completado');
    await q("UPDATE orders SET stock_review_required = TRUE, stock_review_note = 'Ambos bloqueos' WHERE id_order = $1", [ordBoth]);

    const dash = await h.request('GET', '/api/dashboard/summary', { user: operator });
    assert.deepEqual(dash.body.ready_orders.map(o => o.id_order), [ordOk]);
    const blockedIds = dash.body.blocked_ready_orders.map(o => o.id_order);
    assert.equal(blockedIds.length, 3);
    assert.equal(new Set(blockedIds).size, 3, 'no duplica filas con múltiples renglones o bloqueos');
    const bothDash = dash.body.blocked_ready_orders.find(o => o.id_order === ordBoth);
    assert.equal(bothDash.has_stock_shortage, true);
    assert.equal(bothDash.stock_review_required, true);

    const hu25 = await h.request('GET', '/api/reports/orders', { user: operator, query: { from: today, to: today } });
    const rows = hu25.body.rows;
    // Ninguna orden duplicada
    assert.equal(new Set(rows.map(r => r.id_order)).size, rows.length);
    const okRow = rows.find(r => r.id_order === ordOk);
    assert.equal(okRow.is_ready, true);
    assert.equal(okRow.is_overdue, false);
    assert.equal(okRow.is_pickup_overdue, true);
    const bothRow = rows.find(r => r.id_order === ordBoth);
    assert.equal(bothRow.is_ready, false);
    assert.equal(bothRow.is_delivery_blocked, true);
    assert.equal(bothRow.has_stock_shortage, true);
    assert.equal(bothRow.stock_review_required, true);
    assert.equal(hu25.body.summary.ready, 1);
    assert.equal(hu25.body.summary.blocked_ready, 3);

    // Filtros incompatibles en API devuelven vacío y PDF 409
    for (const qCombo of [
      { status: 'pendiente', situation: 'ready' },
      { status: 'entregado', situation: 'overdue' },
      { status: 'cancelado', situation: 'overdue' }
    ]) {
      const r = await h.request('GET', '/api/reports/orders', { user: operator, query: { from: today, to: today, ...qCombo } });
      assert.equal(r.status, 200);
      assert.equal(r.body.empty, true);
      assert.equal(r.body.rows.length, 0);
      const p = await h.request('GET', '/api/reports/orders/pdf', { user: operator, query: { from: today, to: today, ...qCombo } });
      assert.equal(p.status, 409);
    }
  });

  test('Insumos con unidad m2: alta, edición sin perder unidad, mts conservado y HU26/PDF', async () => {
    const createM2 = await h.request('POST', '/api/supplies', {
      user: admin,
      body: { name: 'Lona Frontlit E1', unit_of_measurement: 'm2', current_stock: 6, minimum_stock: 6, unit_cost: 5000, provider: 'Prov Lona' }
    });
    assert.equal(createM2.status, 201);
    assert.equal(createM2.body.supply.unit_of_measurement, 'm2');
    const idM2 = createM2.body.supply.id_supply;

    const createMts = await h.request('POST', '/api/supplies', {
      user: admin,
      body: { name: 'Cinta Lineal E1', unit_of_measurement: 'mts', current_stock: 10, minimum_stock: 2, unit_cost: 300, provider: 'Prov Cinta' }
    });
    assert.equal(createMts.status, 201);
    assert.equal(createMts.body.supply.unit_of_measurement, 'mts');

    // Editar conservando m2
    const editM2 = await h.request('PUT', `/api/supplies/${idM2}`, {
      user: admin,
      body: { name: 'Lona Frontlit E1', unit_of_measurement: 'm2', current_stock: 6, minimum_stock: 6, unit_cost: 5200, provider: 'Prov Lona' }
    });
    assert.equal(editM2.status, 200);
    assert.equal(editM2.body.supply.unit_of_measurement, 'm2');

    // ID inválido devuelve 404 (no 500)
    assert.equal((await h.request('GET', '/api/supplies/abc', { user: operator })).status, 404);

    // HU26 JSON y PDF muestran m2
    const hu26 = await h.request('GET', '/api/reports/critical-stock', { user: operator, query: { type: 'supply', name: 'Lona Frontlit E1' } });
    assert.equal(hu26.status, 200);
    assert.equal(hu26.body.rows.length, 1);
    assert.equal(hu26.body.rows[0].unit, 'm2');
    assert.equal(hu26.body.rows[0].classification, 'critico');

    const hu26Pdf = await h.request('GET', '/api/reports/critical-stock/pdf', { user: operator, query: { type: 'supply', name: 'Lona Frontlit E1' } });
    assert.equal(hu26Pdf.status, 200);
    assert.equal(hu26Pdf.headers.get('content-type'), 'application/pdf');
    assert.equal(hu26Pdf.headers.get('x-report-rows'), '1');
  });
});
