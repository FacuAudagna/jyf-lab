// Casos obligatorios de la corrección de stock (sección 5 de la orden) contra PostgreSQL de prueba.
require('./helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/api');

let admin;
let operator;
let customer;

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_stock');
  operator = await h.createUser('operador', 'operador_stock');
  customer = await h.createCustomer('Cliente Stock');
});
after(() => h.stop());

const firstLine = async (idOrder) => (await h.orderLines(idOrder))[0];
const cancel = (user, id, body = {}) =>
  h.request('POST', `/api/orders/${id}/cancel`, { user, body: { cancellation_reason: 'El cliente desistió del pedido', ...body } });
const revert = (user, id, body) => h.request('POST', `/api/orders/${id}/revert`, { user, body });
const load = (idProduct, qty) =>
  h.request('PATCH', `/api/products/${idProduct}/stock`, { user: admin, body: { add_quantity: qty, reason: 'Remito de prueba' } });
const treatment = (line, ret, conserve, discard) =>
  [{ id_order_product: line.id_order_product, return_qty: ret, conserve_qty: conserve, discard_qty: discard }];
const movements = async (idProduct) => (await h.pool.query(
  'SELECT movement_type, quantity::float AS quantity, allocated_qty::float AS allocated FROM product_stock_movements WHERE id_product = $1 ORDER BY id_movement',
  [idProduct]
)).rows;

// Orden de un producto en En Producción con stock suficiente
const orderInProduction = async (stockInicial, qty, name) => {
  const idProduct = await h.createProduct({ name, stock: stockInicial });
  const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: qty }]);
  const res = await h.advanceTo(operator, idOrder, 'en_produccion');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return { idProduct, idOrder, line: await firstLine(idOrder) };
};

test('Saldo 10, pedido 4: producción deja 6 y los avances lo conservan', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso avance');
  assert.equal(await h.balance(idProduct), 6);
  assert.equal(line.backed, 4);
  assert.equal(line.pending, 0);
  assert.equal((await h.advance(operator, idOrder, 'completado')).status, 200);
  assert.equal((await h.advance(operator, idOrder, 'entregado')).status, 200);
  assert.equal(await h.balance(idProduct), 6);
  assert.deepEqual((await movements(idProduct)).map(m => m.movement_type), ['consumo']);
});

test('Cancelación previa a cualquier afectación no cambia el saldo', async () => {
  const idProduct = await h.createProduct({ name: 'Caso sin afectar', stock: 10 });
  const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 4 }]);
  await h.advanceTo(operator, idOrder, 'en_diseno');
  const res = await cancel(operator, idOrder);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(await h.balance(idProduct), 10);
  assert.equal(await h.movementCount(idProduct), 0);
});

test('Recuperación total: de 6 a 10 con reintegro real 4', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso total');
  const res = await cancel(operator, idOrder, { treatment: treatment(line, 4, 0, 0) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(await h.balance(idProduct), 10);
  const movs = await movements(idProduct);
  assert.deepEqual(movs.map(m => [m.movement_type, m.quantity]), [['consumo', -4], ['reintegro', 4]]);
});

test('Recuperación parcial 3/0/1 y reactivación que produce 4 nuevas deja 5', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso parcial');
  const res = await cancel(operator, idOrder, { treatment: treatment(line, 3, 0, 1) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(await h.balance(idProduct), 9);
  const react = await revert(operator, idOrder, { target_status: 'en_produccion', reason: 'Cliente retomó el pedido' });
  assert.equal(react.status, 200, JSON.stringify(react.body));
  assert.equal(await h.balance(idProduct), 5);
  const l = await firstLine(idOrder);
  assert.equal(l.backed, 4);
  assert.equal(l.conserved, 0);
});

test('Conservación parcial 3/1/0: reactivar usando la conservada afecta 3 y deja 6', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso conservada');
  assert.equal((await cancel(operator, idOrder, { treatment: treatment(line, 3, 1, 0) })).status, 200);
  assert.equal(await h.balance(idProduct), 9);
  assert.equal((await firstLine(idOrder)).conserved, 1);
  const react = await revert(operator, idOrder, {
    target_status: 'en_produccion',
    conserved_decisions: [{ id_order_product: line.id_order_product, reuse_qty: 1, return_qty: 0, discard_qty: 0 }]
  });
  assert.equal(react.status, 200, JSON.stringify(react.body));
  assert.equal(await h.balance(idProduct), 6);
  const l = await firstLine(idOrder);
  assert.deepEqual([l.demand, l.backed, l.pending, l.conserved], [4, 4, 0, 0]);
});

test('Todo conservado: cancelar no aumenta y reactivar no vuelve a descontar', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso todo conservado');
  assert.equal((await cancel(operator, idOrder, { treatment: treatment(line, 0, 4, 0) })).status, 200);
  assert.equal(await h.balance(idProduct), 6);
  const before = await h.movementCount(idProduct);
  const react = await revert(operator, idOrder, {
    target_status: 'en_produccion',
    conserved_decisions: [{ id_order_product: line.id_order_product, reuse_qty: 4, return_qty: 0, discard_qty: 0 }]
  });
  assert.equal(react.status, 200, JSON.stringify(react.body));
  assert.equal(await h.balance(idProduct), 6);
  assert.equal(await h.movementCount(idProduct), before);
});

test('Reactivar sin decidir las conservadas se rechaza sin cambios', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso decisión obligatoria');
  assert.equal((await cancel(operator, idOrder, { treatment: treatment(line, 0, 4, 0) })).status, 200);
  const res = await revert(operator, idOrder, { target_status: 'en_produccion' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_TREATMENT');
  assert.equal((await h.getOrder(idOrder)).status, 'cancelado');
  assert.equal(await h.balance(idProduct), 6);
});

test('Todo perdido: cancelar no aumenta y reactivar demandando 4 deja 2', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso perdido');
  assert.equal((await cancel(operator, idOrder, { treatment: treatment(line, 0, 0, 4) })).status, 200);
  assert.equal(await h.balance(idProduct), 6);
  const react = await revert(operator, idOrder, { target_status: 'en_produccion' });
  assert.equal(react.status, 200, JSON.stringify(react.body));
  assert.equal(await h.balance(idProduct), 2);
});

test('Retrocesos dentro del conjunto descontado no generan movimientos', async () => {
  const { idProduct, idOrder } = await orderInProduction(10, 4, 'Caso retroceso interno');
  await h.advance(operator, idOrder, 'completado');
  assert.equal((await revert(operator, idOrder, { target_status: 'en_produccion' })).status, 200);
  await h.advance(operator, idOrder, 'completado');
  await h.advance(operator, idOrder, 'entregado');
  assert.equal((await revert(operator, idOrder, { target_status: 'completado' })).status, 200);
  assert.equal(await h.balance(idProduct), 6);
  assert.equal(await h.movementCount(idProduct), 1);
});

test('Retroceso desde Entregado exige confirmar control del taller para devolver o conservar', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso entregado');
  await h.advance(operator, idOrder, 'completado');
  await h.advance(operator, idOrder, 'entregado');
  const sinConfirmar = await revert(operator, idOrder, { target_status: 'en_diseno', treatment: treatment(line, 2, 0, 2) });
  assert.equal(sinConfirmar.status, 400);
  assert.equal(sinConfirmar.body.code, 'WORKSHOP_CONTROL_REQUIRED');
  assert.equal(await h.balance(idProduct), 6);
  const ok = await revert(operator, idOrder, {
    target_status: 'en_diseno', treatment: treatment(line, 2, 0, 2), workshop_control_confirmed: true
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(await h.balance(idProduct), 8);
  const events = (await h.pool.query(
    "SELECT event_type FROM order_stock_events WHERE id_order = $1 AND event_type = 'devolucion_declarada'", [idOrder]
  )).rows;
  assert.equal(events.length, 1);
});

test('Saldo 4, demanda 6: sin confirmar nada cambia; confirmado -2 y entrega rechazada', async () => {
  const idProduct = await h.createProduct({ name: 'Caso faltante', stock: 4 });
  const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 6 }]);
  await h.advanceTo(operator, idOrder, 'en_diseno');
  const warn = await h.advance(operator, idOrder, 'en_produccion');
  assert.equal(warn.status, 409);
  assert.equal(warn.body.code, 'INSUFFICIENT_STOCK');
  assert.equal(warn.body.stock_check[0].missing, 2);
  assert.equal(await h.balance(idProduct), 4);
  assert.equal((await h.getOrder(idOrder)).status, 'en_diseno');
  assert.equal(await h.movementCount(idProduct), 0);

  const ok = await h.advance(operator, idOrder, 'en_produccion', { allow_negative_stock: true });
  assert.equal(ok.status, 200);
  assert.equal(await h.balance(idProduct), -2);
  const l = await firstLine(idOrder);
  assert.deepEqual([l.backed, l.pending], [4, 2]);
  assert.equal((await h.advance(operator, idOrder, 'completado')).status, 200);
  const deliver = await h.advance(operator, idOrder, 'entregado', { allow_negative_stock: true });
  assert.equal(deliver.status, 409);
  assert.equal(deliver.body.code, 'ORDER_STOCK_UNRESOLVED');
  assert.equal(deliver.body.requires_confirmation, undefined);
  assert.equal(deliver.body.lines[0].pending_qty, 2);

  // Carga 1: saldo -1 y pendiente 1, sigue bloqueada
  assert.equal((await load(idProduct, 1)).status, 200);
  assert.equal(await h.balance(idProduct), -1);
  assert.equal((await firstLine(idOrder)).pending, 1);
  assert.equal((await h.advance(operator, idOrder, 'entregado')).status, 409);
  // Nueva carga 1: saldo 0, pendiente 0, se entrega sin otro descuento
  assert.equal((await load(idProduct, 1)).status, 200);
  assert.equal(await h.balance(idProduct), 0);
  assert.equal((await firstLine(idOrder)).pending, 0);
  assert.equal((await h.advance(operator, idOrder, 'entregado')).status, 200);
  assert.equal(await h.balance(idProduct), 0);
  const covers = (await movements(idProduct)).filter(m => m.movement_type === 'cobertura');
  assert.deepEqual(covers.map(m => [m.quantity, m.allocated]), [[0, 1], [0, 1]]);
});

test('Saldo -2 por otra orden: la nueva demanda 3 tiene faltante 3, no 5', async () => {
  const idProduct = await h.createProduct({ name: 'Caso déficit previo', stock: 0 });
  const otra = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 2 }]);
  await h.advanceTo(operator, otra, 'en_diseno');
  await h.advance(operator, otra, 'en_produccion', { allow_negative_stock: true });
  assert.equal(await h.balance(idProduct), -2);

  const nueva = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 3 }]);
  await h.advanceTo(operator, nueva, 'en_diseno');
  const warn = await h.advance(operator, nueva, 'en_produccion');
  assert.equal(warn.status, 409);
  assert.equal(warn.body.stock_check[0].missing, 3);
  await h.advance(operator, nueva, 'en_produccion', { allow_negative_stock: true });
  assert.equal((await firstLine(nueva)).pending, 3);
  assert.equal(await h.balance(idProduct), -5);
});

test('Cancelación con faltante: libera 2 y devuelve 3 desde -2, saldo 3', async () => {
  const idProduct = await h.createProduct({ name: 'Caso cancelación con faltante', stock: 4 });
  const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 6 }]);
  await h.advanceTo(operator, idOrder, 'en_diseno');
  await h.advance(operator, idOrder, 'en_produccion', { allow_negative_stock: true });
  const line = await firstLine(idOrder);
  // La distribución debe explicar solo las 4 respaldadas: 5 unidades se rechazan
  const mal = await cancel(operator, idOrder, { treatment: treatment(line, 5, 0, 1) });
  assert.equal(mal.status, 400);
  const res = await cancel(operator, idOrder, { treatment: treatment(line, 3, 0, 1) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(await h.balance(idProduct), 3);
  const movs = await movements(idProduct);
  assert.deepEqual(movs.slice(1).map(m => [m.movement_type, m.quantity]), [['liberacion', 2], ['reintegro', 3]]);
  assert.deepEqual(res.body.refunded_items.map(i => i.quantity), [3]);
  assert.deepEqual(res.body.released_items.map(i => i.quantity), [2]);
});

test('Dos pedidos y una carga parcial: prioridad estable y entrega del pedido respaldado', async () => {
  const idProduct = await h.createProduct({ name: 'Caso dos pedidos', stock: 0 });
  const a = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 2 }]);
  const b = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 3 }]);
  for (const id of [a, b]) {
    await h.advanceTo(operator, id, 'en_diseno');
    assert.equal((await h.advance(operator, id, 'en_produccion', { allow_negative_stock: true })).status, 200);
    await h.advance(operator, id, 'completado');
  }
  assert.equal(await h.balance(idProduct), -5);
  assert.equal((await load(idProduct, 3)).status, 200);
  assert.equal(await h.balance(idProduct), -2);
  assert.equal((await firstLine(a)).pending, 0);
  assert.equal((await firstLine(b)).pending, 2);
  assert.equal((await firstLine(b)).backed, 1);
  assert.equal((await h.advance(operator, a, 'entregado')).status, 200);
  assert.equal((await h.advance(operator, b, 'entregado')).status, 409);
});

test('Conteo de unidades libres con compromisos pendientes: saldo F - P y cobertura', async () => {
  const idProduct = await h.createProduct({ name: 'Caso conteo', stock: 1 });
  const idOrder = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 4 }]);
  await h.advanceTo(operator, idOrder, 'en_diseno');
  await h.advance(operator, idOrder, 'en_produccion', { allow_negative_stock: true });
  assert.equal(await h.balance(idProduct), -3);
  const res = await h.request('PATCH', `/api/products/${idProduct}/stock`, {
    user: admin, body: { counted_free: 5, reason: 'Conteo de fin de mes' }
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  // P = 3, F = 5: saldo objetivo 2; las 3 pendientes quedan respaldadas
  assert.equal(await h.balance(idProduct), 2);
  assert.equal((await firstLine(idOrder)).pending, 0);
  const verified = await h.request('PATCH', `/api/products/${idProduct}/stock`, { user: admin, body: { counted_free: 2 } });
  assert.equal(verified.status, 200);
  const last = (await movements(idProduct)).pop();
  assert.deepEqual([last.movement_type, last.quantity], ['ajuste', 0]);
});

test('Solicitud repetida, doble clic y confirmación antigua no duplican efectos', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso idempotencia');
  const order = await h.getOrder(idOrder);
  const body = { treatment: treatment(line, 4, 0, 0), request_id: 'prueba-idempotencia-0001', expected_version: order.row_version };
  const first = await cancel(operator, idOrder, body);
  assert.equal(first.status, 200);
  const repeated = await cancel(operator, idOrder, body);
  assert.equal(repeated.status, 200);
  assert.equal(repeated.body.idempotent_replay, true);
  assert.equal(await h.balance(idProduct), 10);
  assert.equal((await movements(idProduct)).filter(m => m.movement_type === 'reintegro').length, 1);

  // Doble clic simultáneo sin clave: una gana y la otra recibe conflicto por versión
  const other = await orderInProduction(10, 4, 'Caso doble clic');
  const version = (await h.getOrder(other.idOrder)).row_version;
  const payload = { treatment: treatment(other.line, 4, 0, 0), expected_version: version };
  const results = await Promise.all([cancel(operator, other.idOrder, payload), cancel(operator, other.idOrder, payload)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal(results.find(r => r.status === 409).body.code, 'STALE_ORDER_STATE');
  assert.equal(await h.balance(other.idProduct), 10);

  // Confirmación de «Avanzar igual» preparada sobre una versión anterior
  const p = await h.createProduct({ name: 'Caso confirmación antigua', stock: 1 });
  const o = await h.createOrder(operator, customer, [{ id_product: p, quantity: 3 }]);
  await h.advanceTo(operator, o, 'en_diseno');
  const oldVersion = (await h.getOrder(o)).row_version;
  await h.advance(operator, o, 'en_produccion', { allow_negative_stock: true });
  const stale = await h.advance(operator, o, 'en_produccion', { allow_negative_stock: true, expected_version: oldVersion });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, 'STALE_ORDER_STATE');
  assert.equal(await h.balance(p), -2);
});

test('Cantidades inválidas se rechazan sin cambios ni transacciones abiertas', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso inválidos');
  const movsBefore = await h.movementCount(idProduct);
  const invalid = [
    treatment(line, -1, 0, 5),
    treatment(line, 5, 0, 0),
    treatment(line, 'abc', 0, 4),
    treatment(line, 'Infinity', 0, 0),
    treatment(line, '1.234', 0, 2.766),
    treatment(line, '1e1', 0, 0),
    [...treatment(line, 2, 0, 0), ...treatment(line, 2, 0, 0)],
    [{ id_order_product: 999999, return_qty: 4, conserve_qty: 0, discard_qty: 0 }],
    []
  ];
  for (const t of invalid) {
    const res = await cancel(operator, idOrder, { treatment: t });
    assert.equal(res.status, 400, `${JSON.stringify(t)} -> ${res.status}`);
  }
  assert.equal((await h.getOrder(idOrder)).status, 'en_produccion');
  assert.equal(await h.balance(idProduct), 6);
  assert.equal(await h.movementCount(idProduct), movsBefore);
  const loadBad = await h.request('PATCH', `/api/products/${idProduct}/stock`, { user: admin, body: { add_quantity: '2.555' } });
  assert.equal(loadBad.status, 400);
  const idle = await h.pool.query(`
    SELECT COUNT(*)::int AS n FROM pg_stat_activity
    WHERE datname = current_database() AND state LIKE 'idle in transaction%'
  `);
  assert.equal(idle.rows[0].n, 0);
});

test('Edición de una orden retrocedida conserva el vínculo con el trabajo conservado', async () => {
  const { idProduct, idOrder, line } = await orderInProduction(10, 4, 'Caso edición');
  const r = await revert(operator, idOrder, { target_status: 'pendiente', treatment: treatment(line, 2, 2, 0) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await h.balance(idProduct), 8);
  const extra = await h.createProduct({ name: 'Caso edición extra', stock: 5 });
  const edit = (items) => h.request('PUT', `/api/orders/${idOrder}`, {
    user: operator, body: { id_customer: customer, delivery_date: '2099-12-31', observaciones: 'Cambio de diseño', items }
  });
  const ok = await edit([{ id_product: idProduct, quantity: 5 }, { id_product: extra, quantity: 1 }]);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const lines = await h.orderLines(idOrder);
  assert.equal(lines[0].id_order_product, line.id_order_product);
  assert.equal(lines[0].conserved, 2);
  assert.equal(await h.balance(idProduct), 8);
  const reduce = await edit([{ id_product: idProduct, quantity: 1 }]);
  assert.equal(reduce.status, 409);
  assert.equal(reduce.body.code, 'ORDER_EDIT_CONSERVED');
  const remove = await edit([{ id_product: extra, quantity: 1 }]);
  assert.equal(remove.status, 409);
  // Al volver a producción se reutilizan las 2 conservadas: se descuentan solo 3
  await h.advanceTo(operator, idOrder, 'en_produccion');
  assert.equal(await h.balance(idProduct), 5);
  // Liberar conservadas en una orden no activa
  const p2 = await orderInProduction(10, 3, 'Caso liberar conservadas');
  await cancel(operator, p2.idOrder, { treatment: treatment(p2.line, 0, 3, 0) });
  const rel = await h.request('POST', `/api/orders/${p2.idOrder}/conserved-release`, {
    user: operator, body: { lines: [{ id_order_product: p2.line.id_order_product, return_qty: 2, discard_qty: 1 }] }
  });
  assert.equal(rel.status, 200, JSON.stringify(rel.body));
  assert.equal(await h.balance(p2.idProduct), 9);
  assert.equal((await firstLine(p2.idOrder)).conserved, 0);
});

test('Permisos: el operador no carga stock ni concilia', async () => {
  const idProduct = await h.createProduct({ name: 'Caso permisos', stock: 1 });
  const res = await h.request('PATCH', `/api/products/${idProduct}/stock`, { user: operator, body: { add_quantity: 1 } });
  assert.equal(res.status, 403);
  const noSession = await h.request('POST', '/api/orders/1/cancel', { body: {} });
  assert.equal(noSession.status, 401);
});

test('Operaciones concurrentes sobre un producto mantienen la consistencia', async () => {
  const idProduct = await h.createProduct({ name: 'Caso concurrencia', stock: 5 });
  const ids = [];
  for (let i = 0; i < 4; i += 1) {
    const id = await h.createOrder(operator, customer, [{ id_product: idProduct, quantity: 2 }]);
    await h.advanceTo(operator, id, 'en_diseno');
    ids.push(id);
  }
  const results = await Promise.all([
    ...ids.map(id => h.advance(operator, id, 'en_produccion', { allow_negative_stock: true })),
    load(idProduct, 1),
    load(idProduct, 1)
  ]);
  assert.ok(results.every(r => r.status === 200), JSON.stringify(results.map(r => [r.status, r.body])));
  // 5 + 2 cargadas - 8 demandadas = -1; 7 unidades respaldadas y 1 pendiente en total
  assert.equal(await h.balance(idProduct), -1);
  const totals = (await h.pool.query(
    'SELECT SUM(backed_qty)::float AS backed, SUM(pending_qty)::float AS pending FROM order_stock_lines WHERE id_product = $1',
    [idProduct]
  )).rows[0];
  assert.deepEqual([totals.backed, totals.pending], [7, 1]);
  // Cancelaciones de órdenes respaldadas y una carga en paralelo: los reintegros y la carga
  // cubren el faltante restante sin asignarlo dos veces
  const lines = await Promise.all(ids.map(firstLine));
  const backedOnly = ids.filter((id, i) => lines[i].pending === 0);
  const withPending = ids.find((id, i) => lines[i].pending > 0);
  const cancels = backedOnly.map((id) => {
    const l = lines[ids.indexOf(id)];
    return cancel(operator, id, { treatment: treatment(l, l.backed, 0, 0) });
  });
  const mixed = await Promise.all([...cancels, load(idProduct, 1)]);
  assert.ok(mixed.every(r => r.status === 200), JSON.stringify(mixed.map(r => [r.status, r.body])));
  const last = await firstLine(withPending);
  assert.deepEqual([last.backed, last.pending], [2, 0]);
  assert.equal((await cancel(operator, withPending, { treatment: treatment(last, 2, 0, 0) })).status, 200);
  // 5 iniciales + 3 cargadas, todas libres otra vez
  assert.equal(await h.balance(idProduct), 8);
  const left = (await h.pool.query(
    'SELECT COALESCE(SUM(pending_qty), 0)::float AS p FROM order_stock_lines WHERE id_product = $1', [idProduct]
  )).rows[0].p;
  assert.equal(left, 0);
});
