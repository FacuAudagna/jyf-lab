// Regresiones de la revisión de Codex (docs/sprint-5/revision-codex-sprint5.md): C1 a C3.
// C4 (renglones duplicados de datos anteriores) está en migration-duplicates.test.js.
require('./helpers/env');
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/api');

let admin;
let admin2;
let operator;
let customer;

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_regresion');
  admin2 = await h.createUser('admin', 'admin_regresion_2');
  operator = await h.createUser('operador', 'operador_regresion');
  customer = await h.createCustomer('Cliente Regresión');
});
after(() => h.stop());

const firstLine = async (idOrder) => (await h.orderLines(idOrder))[0];
const treatment = (line, ret, conserve, discard) =>
  [{ id_order_product: line.id_order_product, return_qty: ret, conserve_qty: conserve, discard_qty: discard }];
const cancel = (id, body) => h.request('POST', `/api/orders/${id}/cancel`, { user: operator, body: { cancellation_reason: 'Prueba de regresión', ...body } });
const revert = (id, body) => h.request('POST', `/api/orders/${id}/revert`, { user: operator, body });
const declaredEvents = async (idOrder) => (await h.pool.query(
  "SELECT COUNT(*)::int AS n FROM order_stock_events WHERE id_order = $1 AND event_type = 'devolucion_declarada'", [idOrder]
)).rows[0].n;
const snapshot = async (idProduct, idOrder) => ({
  balance: await h.balance(idProduct),
  movements: await h.movementCount(idProduct),
  status: (await h.getOrder(idOrder)).status,
  events: (await h.pool.query('SELECT COUNT(*)::int AS n FROM order_stock_events WHERE id_order = $1', [idOrder])).rows[0].n
});

const deliveredOrder = async (name, qty = 4) => {
  const idProduct = await h.createProduct({ name, stock: 10 });
  const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: qty }]);
  const res = await h.advanceTo(operator, idOrder, 'entregado');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return { idProduct, idOrder, line: await firstLine(idOrder) };
};

describe('C1 - devolución de un pedido entregado por rutas indirectas', () => {
  test('Entregado -> Completado -> Cancelado exige confirmar el control del taller', async () => {
    const { idProduct, idOrder, line } = await deliveredOrder('C1 cancelación indirecta');
    assert.equal((await revert(idOrder, { target_status: 'completado' })).status, 200);
    const before = await snapshot(idProduct, idOrder);
    const rejected = await cancel(idOrder, { treatment: treatment(line, 4, 0, 0) });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.code, 'WORKSHOP_CONTROL_REQUIRED');
    assert.deepEqual(await snapshot(idProduct, idOrder), before);
    const ok = await cancel(idOrder, { treatment: treatment(line, 4, 0, 0), workshop_control_confirmed: true });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(await h.balance(idProduct), 10);
    assert.equal(await declaredEvents(idOrder), 1);
  });

  test('Entregado -> En Producción -> Pendiente: conservar también exige la confirmación', async () => {
    const { idProduct, idOrder, line } = await deliveredOrder('C1 retroceso indirecto');
    assert.equal((await revert(idOrder, { target_status: 'en_produccion' })).status, 200);
    const before = await snapshot(idProduct, idOrder);
    const rejected = await revert(idOrder, { target_status: 'pendiente', treatment: treatment(line, 0, 4, 0) });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.code, 'WORKSHOP_CONTROL_REQUIRED');
    assert.deepEqual(await snapshot(idProduct, idOrder), before);
    // Las unidades que quedaron con el cliente pueden darse por no utilizables sin confirmar
    const discarded = await revert(idOrder, { target_status: 'pendiente', treatment: treatment(line, 0, 0, 4) });
    assert.equal(discarded.status, 200, JSON.stringify(discarded.body));
    assert.equal(await h.balance(idProduct), 6);
    assert.equal(await declaredEvents(idOrder), 0);
  });

  test('La conservación confirmada se libera luego sin pedir otra vez la devolución', async () => {
    const { idProduct, idOrder, line } = await deliveredOrder('C1 conservar y liberar');
    await revert(idOrder, { target_status: 'completado' });
    const ok = await cancel(idOrder, { treatment: treatment(line, 0, 4, 0), workshop_control_confirmed: true });
    assert.equal(ok.status, 200);
    assert.equal(await declaredEvents(idOrder), 1);
    const rel = await h.request('POST', `/api/orders/${idOrder}/conserved-release`, {
      user: operator, body: { lines: [{ id_order_product: line.id_order_product, return_qty: 4, discard_qty: 0 }] }
    });
    assert.equal(rel.status, 200, JSON.stringify(rel.body));
    assert.equal(await h.balance(idProduct), 10);
  });

  test('Un nuevo ciclo sin entrega no pide la confirmación; una nueva entrega la vuelve a exigir', async () => {
    const { idProduct, idOrder, line } = await deliveredOrder('C1 nuevo ciclo');
    await revert(idOrder, { target_status: 'completado' });
    assert.equal((await cancel(idOrder, { treatment: treatment(line, 4, 0, 0), workshop_control_confirmed: true })).status, 200);
    // Reactivar en producción: ciclo nuevo, todavía no entregado
    assert.equal((await revert(idOrder, { target_status: 'en_produccion' })).status, 200);
    const l2 = await firstLine(idOrder);
    const noDelivery = await revert(idOrder, { target_status: 'en_diseno', treatment: treatment(l2, 4, 0, 0) });
    assert.equal(noDelivery.status, 200, JSON.stringify(noDelivery.body));
    assert.equal(await h.balance(idProduct), 10);
    // Nueva entrega: la condición vuelve a establecerse
    await h.advanceTo(operator, idOrder, 'entregado');
    await revert(idOrder, { target_status: 'completado' });
    const l3 = await firstLine(idOrder);
    const rejected = await cancel(idOrder, { treatment: treatment(l3, 4, 0, 0) });
    assert.equal(rejected.body.code, 'WORKSHOP_CONTROL_REQUIRED');
  });
});

describe('C2 - idempotencia de cargas y conteos', () => {
  const load = (idProduct, body, user = admin) => h.request('PATCH', `/api/products/${idProduct}/stock`, { user, body });

  test('Misma carga y clave, secuencial y concurrente: un solo efecto', async () => {
    const idProduct = await h.createProduct({ name: 'C2 carga repetida', stock: 0 });
    const body = { add_quantity: 3, request_id: 'regresion-carga-0001', reason: 'Mismo ingreso reenviado' };
    const first = await load(idProduct, body);
    const second = await load(idProduct, body);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(second.body.idempotent_replay, true);
    assert.equal(await h.balance(idProduct), 3);
    assert.equal(await h.movementCount(idProduct), 1);

    // Saldo 0 y un faltante de 2: la carga de 5 debe cubrirlo una sola vez
    const p2 = await h.createProduct({ name: 'C2 carga concurrente', stock: 0 });
    const o = await h.createOrder(operator, customer, [{ id_product: p2, quantity: 2 }]);
    await h.advanceTo(operator, o, 'en_diseno');
    await h.advance(operator, o, 'en_produccion', { allow_negative_stock: true });
    const concurrent = { add_quantity: 5, request_id: 'regresion-carga-0002' };
    const results = await Promise.all([load(p2, concurrent), load(p2, concurrent), load(p2, concurrent)]);
    assert.ok(results.every(r => r.status === 200));
    assert.equal(results.filter(r => r.body.idempotent_replay).length, 2);
    assert.equal(await h.balance(p2), 3);
    const covers = (await h.pool.query("SELECT COUNT(*)::int AS n FROM product_stock_movements WHERE id_product = $1 AND movement_type = 'cobertura'", [p2])).rows[0].n;
    assert.equal(covers, 1);
  });

  test('Dos ingresos deliberados con claves distintas se aplican ambos', async () => {
    const idProduct = await h.createProduct({ name: 'C2 dos ingresos', stock: 0 });
    assert.equal((await load(idProduct, { add_quantity: 3, request_id: 'regresion-carga-0101' })).status, 200);
    assert.equal((await load(idProduct, { add_quantity: 3, request_id: 'regresion-carga-0102' })).status, 200);
    assert.equal(await h.balance(idProduct), 6);
  });

  test('Reintento de conteo: no duplica la asignación ni recalcula', async () => {
    const idProduct = await h.createProduct({ name: 'C2 conteo', stock: 1 });
    const o = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 4 }]);
    await h.advanceTo(operator, o, 'en_diseno');
    await h.advance(operator, o, 'en_produccion', { allow_negative_stock: true });
    const body = { counted_free: 5, request_id: 'regresion-conteo-0001' };
    assert.equal((await load(idProduct, body)).status, 200);
    const balanceAfter = await h.balance(idProduct);
    const movementsAfter = await h.movementCount(idProduct);
    // Otra orden toma unidades libres; el reintento del mismo conteo no debe aplicarse de nuevo
    const o2 = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 1 }]);
    await h.advanceTo(operator, o2, 'en_produccion');
    const movementsMid = await h.movementCount(idProduct);
    const replay = await load(idProduct, body);
    assert.equal(replay.body.idempotent_replay, true);
    assert.equal(await h.movementCount(idProduct), movementsMid);
    assert.equal(await h.balance(idProduct), balanceAfter - 1);
    assert.ok(movementsMid > movementsAfter);
  });

  test('Un error antes del commit no guarda un éxito: el reintento corregido aplica', async () => {
    const idProduct = await h.createProduct({ name: 'C2 error previo', stock: 0 });
    const bad = await load(idProduct, { add_quantity: '1.234', request_id: 'regresion-carga-0201' });
    assert.equal(bad.status, 400);
    const okRes = await load(idProduct, { add_quantity: 2, request_id: 'regresion-carga-0201' });
    assert.equal(okRes.status, 200);
    assert.notEqual(okRes.body.idempotent_replay, true);
    assert.equal(await h.balance(idProduct), 2);
  });
});

describe('C3 - alcance de la clave de idempotencia', () => {
  test('La clave no se reutiliza en otra orden, operación, contenido o actor', async () => {
    const p = await h.createProduct({ name: 'C3 producto', stock: 20 });
    const a = await h.createOrder(operator, customer, [{ id_product: p, quantity: 1 }]);
    const b = await h.createOrder(operator, customer, [{ id_product: p, quantity: 1 }]);
    const key = 'regresion-alcance-0001';
    const first = await h.advance(operator, a, 'en_diseno', { request_id: key });
    assert.equal(first.status, 200);
    // Replay válido: misma orden, mismo contenido, mismo actor
    const replay = await h.advance(operator, a, 'en_diseno', { request_id: key });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.idempotent_replay, true);
    // Otra orden
    const otherOrder = await h.advance(operator, b, 'en_diseno', { request_id: key });
    assert.equal(otherOrder.status, 409);
    assert.equal(otherOrder.body.code, 'REQUEST_ID_CONFLICT');
    assert.equal(otherOrder.body.order, undefined);
    assert.equal((await h.getOrder(b)).status, 'pendiente');
    // Otro tipo de operación sobre la misma orden
    const otherType = await cancel(a, { request_id: key });
    assert.equal(otherType.status, 409);
    assert.equal((await h.getOrder(a)).status, 'en_diseno');
    // Otro contenido (otra nota)
    const otherContent = await h.advance(operator, a, 'en_diseno', { request_id: key, notes: 'distinto' });
    assert.equal(otherContent.status, 409);
    // Otro actor
    const otherActor = await h.request('PATCH', `/api/orders/${a}/status`, { user: admin, body: { next_status: 'en_diseno', request_id: key } });
    assert.equal(otherActor.status, 409);
    // Otro producto y otra cantidad en Productos
    const p2 = await h.createProduct({ name: 'C3 producto 2', stock: 0 });
    const loadKey = 'regresion-alcance-0002';
    assert.equal((await h.request('PATCH', `/api/products/${p}/stock`, { user: admin, body: { add_quantity: 1, request_id: loadKey } })).status, 200);
    const otherProduct = await h.request('PATCH', `/api/products/${p2}/stock`, { user: admin, body: { add_quantity: 1, request_id: loadKey } });
    assert.equal(otherProduct.status, 409);
    assert.equal(await h.balance(p2), 0);
    const otherQty = await h.request('PATCH', `/api/products/${p}/stock`, { user: admin, body: { add_quantity: 2, request_id: loadKey } });
    assert.equal(otherQty.status, 409);
    const otherAdmin = await h.request('PATCH', `/api/products/${p}/stock`, { user: admin2, body: { add_quantity: 1, request_id: loadKey } });
    assert.equal(otherAdmin.status, 409);
    // Una clave de orden no sirve en Productos
    const crossed = await h.request('PATCH', `/api/products/${p}/stock`, { user: operator, body: { add_quantity: 1, request_id: key } });
    assert.equal(crossed.status, 403);
    const crossedAdmin = await h.request('PATCH', `/api/products/${p}/stock`, { user: admin, body: { add_quantity: 1, request_id: key } });
    assert.equal(crossedAdmin.status, 409);
    assert.equal(await h.balance(p), 21);
  });

  test('Otro tratamiento con la misma clave se rechaza sin cambios', async () => {
    const p = await h.createProduct({ name: 'C3 tratamiento', stock: 10 });
    const o = await h.createOrder(operator, customer, [{ id_product: p, quantity: 4 }]);
    await h.advanceTo(operator, o, 'en_produccion');
    const line = await firstLine(o);
    const key = 'regresion-tratamiento-0001';
    const first = await cancel(o, { treatment: treatment(line, 4, 0, 0), request_id: key });
    assert.equal(first.status, 200);
    const changed = await cancel(o, { treatment: treatment(line, 0, 0, 4), request_id: key });
    assert.equal(changed.status, 409);
    assert.equal(changed.body.code, 'REQUEST_ID_CONFLICT');
    assert.equal(await h.balance(p), 10);
  });
});
