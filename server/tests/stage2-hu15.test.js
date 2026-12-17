// Etapa 2 · HU15 B1: consumo explícito de insumos por orden en producción (solo administrador).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('zlib');
const h = require('./helpers/api');

const extractPdfText = (buf) => {
  const raw = buf.toString('latin1');
  let out = raw;
  const regex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m;
  while ((m = regex.exec(raw)) !== null) {
    try {
      const inflated = zlib.inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
      out += '\n' + inflated;
      // PDFKit escribe textos WinAnsi como hex <...>
      const decodedHex = inflated.replace(/<([0-9a-fA-F]{4,})>/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'));
      out += '\n' + decodedHex;
    } catch { /* stream no comprimido */ }
  }
  return out;
};

let admin, admin2, operator, customerId;

const createSupply = async (user, data) => {
  const res = await h.request('POST', '/api/supplies', { user, body: { provider: 'Proveedor Test', ...data } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.supply;
};

const supplyStock = async (idSupply) => {
  const r = await h.pool.query('SELECT current_stock::float AS s FROM supplies WHERE id_supply = $1', [idSupply]);
  return r.rows[0].s;
};

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_s2');
  admin2 = await h.createUser('admin', 'admin2_s2');
  operator = await h.createUser('operador', 'operador_s2');
  customerId = await h.createCustomer('Cliente Etapa 2');
});

after(async () => { await h.stop(); });

test('HU15 B1: orden de 6 con 4 disponibles, 4 m2 de lona a $5.000, alerta crítica, costos ocultos al operador y sin doble descuento', async () => {
  const lona = await createSupply(admin, {
    name: 'Lona frontlight S2',
    unit_of_measurement: 'm2',
    current_stock: 10,
    minimum_stock: 6,
    unit_cost: 5000,
    provider: 'Proveedor Test'
  });
  const product = await h.createProduct({ name: 'Banner S2', stock: 4, price: 18000 });
  const orderId = await h.createOrder(operator, customerId, [{ id_product: product, quantity: 6 }]);

  // En Pendiente y En Diseño no se permite registrar consumo de insumos
  const beforeDesign = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin, body: { items: [{ id_supply: lona.id_supply, quantity: 1 }] }
  });
  assert.equal(beforeDesign.status, 409);
  assert.equal(beforeDesign.body.code, 'ORDER_NOT_IN_PRODUCTION');

  await h.advance(operator, orderId, 'en_diseno');
  const inDesign = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin, body: { items: [{ id_supply: lona.id_supply, quantity: 1 }] }
  });
  assert.equal(inDesign.status, 409);
  assert.equal(inDesign.body.code, 'ORDER_NOT_IN_PRODUCTION');

  // Operador avanza a producción confirmando el faltante de 2 (-2)
  assert.equal((await h.advance(operator, orderId, 'en_produccion', { allow_negative_stock: true })).status, 200);
  assert.equal(await h.balance(product), -2);

  // Operador NO puede registrar consumo de insumos (403)
  const denied = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: operator, body: { items: [{ id_supply: lona.id_supply, quantity: 4 }] }
  });
  assert.equal(denied.status, 403);

  // Admin declara 4 m2 de lona (de 10 -> quedan 6, mínimo 6 -> crítico, costo interno $20.000)
  const detailBefore = (await h.request('GET', `/api/orders/${orderId}`, { user: admin })).body;
  const consume = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin,
    body: {
      items: [{ id_supply: lona.id_supply, quantity: '4' }],
      notes: 'Fabricación de 2 banners faltantes',
      expected_version: detailBefore.row_version,
      request_id: 'hu15-main-op-001'
    }
  });
  assert.equal(consume.status, 201, JSON.stringify(consume.body));
  assert.equal(consume.body.total_cost, 20000);
  assert.equal(consume.body.consumed_items.length, 1);
  assert.equal(consume.body.consumed_items[0].unit_cost_applied, 5000);
  assert.equal(consume.body.consumed_items[0].subtotal, 20000);
  assert.equal(consume.body.consumed_items[0].new_stock, 6);
  assert.equal(consume.body.critical_supplies.length, 1);
  assert.equal(consume.body.critical_supplies[0].id_supply, lona.id_supply);

  // El saldo del producto terminado sigue en -2 y el insumo quedó en 6 m2
  assert.equal(await h.balance(product), -2);
  assert.equal(await supplyStock(lona.id_supply), 6);

  // Alerta de insumos críticos y HU26 reflejan la lona en estado crítico
  const critCount = await h.request('GET', '/api/supplies/critical-count', { user: operator });
  assert.equal(critCount.status, 200);
  assert.ok(critCount.body.count >= 1);
  const hu26 = await h.request('GET', '/api/reports/critical-stock?type=supply', { user: operator });
  assert.equal(hu26.status, 200, JSON.stringify(hu26.body));
  const lonaRow = hu26.body.rows.find(r => r.id === lona.id_supply && r.item_type === 'supply');
  assert.ok(lonaRow, 'Lona debe aparecer en HU26 críticos');
  assert.equal(Number(lonaRow.current_stock), 6);

  // Admin ve costos internos congelados; Operador ve materiales y cantidades pero SIN costos
  const adminDetail = (await h.request('GET', `/api/orders/${orderId}`, { user: admin })).body;
  assert.equal(adminDetail.supplies_consumed.length, 1);
  assert.equal(adminDetail.supplies_consumed[0].unit_cost_applied, 5000);
  assert.equal(adminDetail.supplies_consumed[0].subtotal, 20000);
  assert.equal(adminDetail.supplies_cost_total, 20000);

  const opDetail = (await h.request('GET', `/api/orders/${orderId}`, { user: operator })).body;
  assert.equal(opDetail.supplies_consumed.length, 1);
  assert.equal(opDetail.supplies_consumed[0].supply_name, 'Lona frontlight S2');
  assert.equal(opDetail.supplies_consumed[0].quantity, 4);
  assert.equal(opDetail.supplies_consumed[0].unit_cost_applied, undefined);
  assert.equal(opDetail.supplies_consumed[0].subtotal, undefined);
  assert.equal(opDetail.supplies_cost_total, undefined);

  // Actualizar el costo del insumo NO altera el costo congelado en order_supplies
  const updSupply = await h.request('PUT', `/api/supplies/${lona.id_supply}`, {
    user: admin,
    body: { name: 'Lona frontlight S2', unit_of_measurement: 'm2', current_stock: 6, minimum_stock: 6, unit_cost: 8500, provider: 'Proveedor Test' }
  });
  assert.equal(updSupply.status, 200);
  const afterCostUpdate = (await h.request('GET', `/api/orders/${orderId}`, { user: admin })).body;
  assert.equal(afterCostUpdate.supplies_consumed[0].unit_cost_applied, 5000);
  assert.equal(afterCostUpdate.supplies_cost_total, 20000);

  // El comprobante PDF del cliente no contiene insumos ni costos internos
  const pdfRes = await h.request('GET', `/api/orders/${orderId}/pdf`, { user: admin });
  assert.equal(pdfRes.status, 200);
  assert.ok((pdfRes.headers.get('content-type') || '').includes('application/pdf'));
  assert.ok(pdfRes.buffer.subarray(0, 5).toString('ascii') === '%PDF-');
  const pdfText = extractPdfText(pdfRes.buffer);
  assert.ok(pdfText.includes('Banner S2'), 'El PDF debe incluir el producto del pedido');
  assert.ok(!pdfText.includes('Lona frontlight S2'), 'El PDF del cliente no debe incluir insumos internos');
  assert.ok(!pdfText.includes('20.000'), 'El PDF del cliente no debe incluir costos internos de insumos');

  // Completar con faltante sigue permitido; cargar 2 productos terminados NO vuelve a descontar insumos
  assert.equal((await h.advance(operator, orderId, 'completado')).status, 200);
  // En Completado ya no se permite declarar más insumos
  const inCompleted = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin, body: { items: [{ id_supply: lona.id_supply, quantity: 1 }] }
  });
  assert.equal(inCompleted.status, 409);

  const load = await h.request('PATCH', `/api/products/${product}/stock`, {
    user: admin, body: { add_quantity: 2, reason: 'Ingreso 2 banners fabricados' }
  });
  assert.equal(load.status, 200);
  assert.equal(await h.balance(product), 0);
  assert.equal(await supplyStock(lona.id_supply), 6); // Sin segundo descuento de lona

  assert.equal((await h.advance(operator, orderId, 'entregado')).status, 200);
  assert.equal(await supplyStock(lona.id_supply), 6);
});

test('HU15 B1: consumos parciales, idempotencia, conflicto de versión (dos usuarios) y validaciones sin cambios parciales', async () => {
  const tinta = await createSupply(admin, {
    name: 'Tinta Cyan S2',
    unit_of_measurement: 'ml',
    current_stock: 50,
    minimum_stock: 10,
    unit_cost: 120
  });
  const vinilo = await createSupply(admin, {
    name: 'Vinilo Blanco S2',
    unit_of_measurement: 'm2',
    current_stock: 5,
    minimum_stock: 2,
    unit_cost: 3000
  });
  const inactiveSup = await createSupply(admin, {
    name: 'Insumo Inactivo S2',
    unit_of_measurement: 'unidades',
    current_stock: 10,
    minimum_stock: 1,
    unit_cost: 500
  });
  assert.equal((await h.request('PATCH', `/api/supplies/${inactiveSup.id_supply}/status`, { user: admin, body: { is_active: false } })).status, 200);

  const product = await h.createProduct({ name: 'Cartel S2', stock: 0, price: 25000 });
  const orderId = await h.createOrder(operator, customerId, [{ id_product: product, quantity: 3 }]);
  await h.advance(operator, orderId, 'en_diseno');
  await h.advance(operator, orderId, 'en_produccion', { allow_negative_stock: true });

  // Validaciones negativas, cero y >2 decimales
  for (const badQty of [0, -1, 'abc', '1.234']) {
    const r = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
      user: admin, body: { items: [{ id_supply: tinta.id_supply, quantity: badQty }] }
    });
    assert.equal(r.status, 400, `Esperaba 400 para qty=${badQty}, recibí ${r.status}`);
  }

  // Insumo inactivo en lote con otro válido -> rechaza TODO sin cambios parciales
  const badInactive = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin,
    body: { items: [{ id_supply: tinta.id_supply, quantity: 5 }, { id_supply: inactiveSup.id_supply, quantity: 1 }] }
  });
  assert.equal(badInactive.status, 400);
  assert.equal(badInactive.body.code, 'SUPPLY_INACTIVE');
  assert.equal(await supplyStock(tinta.id_supply), 50);

  // Stock insuficiente sumando renglones repetidos del mismo insumo -> rechaza TODO sin cambios parciales
  const badSum = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin,
    body: {
      items: [
        { id_supply: tinta.id_supply, quantity: 5 },
        { id_supply: vinilo.id_supply, quantity: 3 },
        { id_supply: vinilo.id_supply, quantity: 3 } // suma 6 > disponible 5
      ]
    }
  });
  assert.equal(badSum.status, 409);
  assert.equal(badSum.body.code, 'INSUFFICIENT_SUPPLY_STOCK');
  assert.equal(await supplyStock(tinta.id_supply), 50);
  assert.equal(await supplyStock(vinilo.id_supply), 5);

  // Primer consumo parcial legítimo con decimales (1.50 m2 de vinilo + 10.25 ml de tinta)
  const v0 = (await h.request('GET', `/api/orders/${orderId}`, { user: admin })).body.row_version;
  const p1 = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin,
    body: {
      items: [{ id_supply: vinilo.id_supply, quantity: '1.5' }, { id_supply: tinta.id_supply, quantity: '10.25' }],
      notes: 'Tanda 1',
      expected_version: v0,
      request_id: 'hu15-partial-001'
    }
  });
  assert.equal(p1.status, 201, JSON.stringify(p1.body));
  assert.equal(await supplyStock(vinilo.id_supply), 3.5);
  assert.equal(await supplyStock(tinta.id_supply), 39.75);

  // Reintento idempotente con el mismo request_id y mismo payload -> no vuelve a descontar
  const replay = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin,
    body: {
      items: [{ id_supply: vinilo.id_supply, quantity: '1.5' }, { id_supply: tinta.id_supply, quantity: '10.25' }],
      notes: 'Tanda 1',
      expected_version: v0,
      request_id: 'hu15-partial-001'
    }
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.idempotent_replay, true);
  assert.equal(await supplyStock(vinilo.id_supply), 3.5);

  // Reutilización indebida del mismo request_id con otro contenido -> 409 REQUEST_ID_CONFLICT
  const conflictKey = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin,
    body: {
      items: [{ id_supply: vinilo.id_supply, quantity: '1' }],
      expected_version: v0,
      request_id: 'hu15-partial-001'
    }
  });
  assert.equal(conflictKey.status, 409);
  assert.equal(conflictKey.body.code, 'REQUEST_ID_CONFLICT');
  assert.equal(await supplyStock(vinilo.id_supply), 3.5);

  // Segundo usuario (admin2) con versión obsoleta v0 -> 409 STALE_ORDER_STATE
  const stale = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin2,
    body: {
      items: [{ id_supply: vinilo.id_supply, quantity: '1' }],
      expected_version: v0,
      request_id: 'hu15-admin2-stale'
    }
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, 'STALE_ORDER_STATE');
  assert.equal(await supplyStock(vinilo.id_supply), 3.5);

  // Segundo consumo parcial legítimo con versión actualizada y nuevo request_id
  const v1 = p1.body.order.row_version;
  const p2 = await h.request('POST', `/api/orders/${orderId}/supplies-consumption`, {
    user: admin2,
    body: {
      items: [{ id_supply: vinilo.id_supply, quantity: '2' }],
      notes: 'Tanda 2',
      expected_version: v1,
      request_id: 'hu15-partial-002'
    }
  });
  assert.equal(p2.status, 201, JSON.stringify(p2.body));
  assert.equal(await supplyStock(vinilo.id_supply), 1.5);
  assert.equal(p2.body.critical_supplies.length, 1);

  const detail = (await h.request('GET', `/api/orders/${orderId}`, { user: admin })).body;
  assert.equal(detail.supplies_consumed.length, 3); // vinilo (1.5), tinta (10.25), vinilo (2)
  assert.equal(detail.supplies_cost_total, 4500 + 1230 + 6000);
});

test('HU15 B1: cobertura total, compra a terceros, reutilización de conservadas y cancelación/retroceso sin reponer insumos', async () => {
  const papel = await createSupply(admin, {
    name: 'Papel Ilustración S2',
    unit_of_measurement: 'unidades',
    current_stock: 20,
    minimum_stock: 5,
    unit_cost: 200
  });

  // Caso A: Cobertura total con stock existente -> se completa y entrega sin registrar insumos
  const prodFull = await h.createProduct({ name: 'Folleto Stock S2', stock: 10, price: 1000 });
  const ordFull = await h.createOrder(operator, customerId, [{ id_product: prodFull, quantity: 4 }]);
  await h.advance(operator, ordFull, 'en_diseno');
  await h.advance(operator, ordFull, 'en_produccion');
  assert.equal((await h.advance(operator, ordFull, 'completado')).status, 200);
  assert.equal((await h.advance(operator, ordFull, 'entregado')).status, 200);
  assert.equal(await supplyStock(papel.id_supply), 20);

  // Caso B: Compra a terceros (sin consumo de insumos) -> carga de producto cubre faltante
  const prodBuy = await h.createProduct({ name: 'Taza Comprada S2', stock: 0, price: 4500 });
  const ordBuy = await h.createOrder(operator, customerId, [{ id_product: prodBuy, quantity: 2 }]);
  await h.advance(operator, ordBuy, 'en_diseno');
  await h.advance(operator, ordBuy, 'en_produccion', { allow_negative_stock: true });
  assert.equal((await h.advance(operator, ordBuy, 'completado')).status, 200);
  assert.equal((await h.request('PATCH', `/api/products/${prodBuy}/stock`, {
    user: admin, body: { add_quantity: 2, reason: 'Compra a proveedor' }
  })).status, 200);
  assert.equal((await h.advance(operator, ordBuy, 'entregado')).status, 200);
  assert.equal(await supplyStock(papel.id_supply), 20);

  // Caso C: Consumo + retroceso + cancelación + reactivación con conservadas -> insumos consumidos se conservan y NO se reponen
  const prodCustom = await h.createProduct({ name: 'Etiqueta Custom S2', stock: 1, price: 3000 });
  const ordCustom = await h.createOrder(operator, customerId, [{ id_product: prodCustom, quantity: 2 }]);
  await h.advance(operator, ordCustom, 'en_diseno');
  await h.advance(operator, ordCustom, 'en_produccion', { allow_negative_stock: true });

  // Consumimos 5 hojas de papel (quedan 15)
  assert.equal((await h.request('POST', `/api/orders/${ordCustom}/supplies-consumption`, {
    user: admin, body: { items: [{ id_supply: papel.id_supply, quantity: 5 }], notes: 'Primera impresión' }
  })).status, 201);
  assert.equal(await supplyStock(papel.id_supply), 15);

  // Cancelamos conservando la 1 unidad respaldada
  const lines = await h.orderLines(ordCustom);
  const cancelRes = await h.request('POST', `/api/orders/${ordCustom}/cancel`, {
    user: operator,
    body: {
      cancellation_reason: 'Cliente pausó el trabajo',
      treatment: [{ id_order_product: lines[0].id_order_product, return_qty: 0, conserve_qty: 1, discard_qty: 0 }]
    }
  });
  assert.equal(cancelRes.status, 200, JSON.stringify(cancelRes.body));
  // El insumo NO se repuso automáticamente (sigue en 15) y order_supplies conserva el registro
  assert.equal(await supplyStock(papel.id_supply), 15);
  const afterCancel = (await h.request('GET', `/api/orders/${ordCustom}`, { user: admin })).body;
  assert.equal(afterCancel.supplies_consumed.length, 1);
  assert.equal(afterCancel.supplies_cost_total, 1000);

  // Reactivamos a en_produccion reutilizando 1 conservada (solo falta 1) y consumimos 2 hojas extra para esa 1 unidad
  const react = await h.request('POST', `/api/orders/${ordCustom}/revert`, {
    user: operator,
    body: {
      target_status: 'en_produccion',
      reason: 'Cliente retoma trabajo',
      allow_negative_stock: true,
      conserved_decisions: [{ id_order_product: lines[0].id_order_product, reuse_qty: 1, return_qty: 0, discard_qty: 0 }]
    }
  });
  assert.equal(react.status, 200, JSON.stringify(react.body));
  assert.equal((await h.request('POST', `/api/orders/${ordCustom}/supplies-consumption`, {
    user: admin, body: { items: [{ id_supply: papel.id_supply, quantity: 2 }], notes: 'Unidad faltante' }
  })).status, 201);
  assert.equal(await supplyStock(papel.id_supply), 13);

  // Retroceso a en_diseno conservando la respaldada tampoco repone los insumos
  const back = await h.request('POST', `/api/orders/${ordCustom}/revert`, {
    user: operator,
    body: {
      target_status: 'en_diseno',
      reason: 'Ajuste menor',
      treatment: [{ id_order_product: lines[0].id_order_product, return_qty: 0, conserve_qty: 1, discard_qty: 0 }]
    }
  });
  assert.equal(back.status, 200, JSON.stringify(back.body));
  assert.equal(await supplyStock(papel.id_supply), 13);
  const finalDetail = (await h.request('GET', `/api/orders/${ordCustom}`, { user: admin })).body;
  assert.equal(finalDetail.supplies_consumed.length, 2);
  assert.equal(finalDetail.supplies_cost_total, 1400);
});
