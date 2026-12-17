// Etapa 3 · HU12 y HT-01: gestión completa de Clientes, preferencias, historial de compras entregadas,
// baja lógica / reactivación, protección de órdenes con cliente inactivo y reimpresión de PDF.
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
      // Une fragmentos hex dentro de operadores TJ (kerning de PDFKit)
      const tjMerged = inflated.replace(/\[([^\]]+)\]\s*TJ/g, (_, inner) => {
        let line = '';
        const hRe = /<([0-9a-fA-F]+)>/g;
        let hm;
        while ((hm = hRe.exec(inner)) !== null) line += Buffer.from(hm[1], 'hex').toString('latin1');
        return line;
      });
      out += '\n' + tjMerged.replace(/<([0-9a-fA-F]{4,})>/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'));
    } catch { /* stream no comprimido */ }
  }
  return out;
};

let admin, operator;

before(async () => {
  await h.start();
  admin = await h.createUser('admin', 'admin_s3');
  operator = await h.createUser('operador', 'operador_s3');
});

after(async () => { await h.stop(); });

test('HU12 / HT-01: permisos, validaciones, teléfonos compartidos y control de email duplicado incluso concurrente', async () => {
  // Validaciones obligatorias
  const noName = await h.request('POST', '/api/customers', { user: operator, body: { phone: '351-111' } });
  assert.equal(noName.status, 400);
  const noPhone = await h.request('POST', '/api/customers', { user: operator, body: { name: 'Sin Tel' } });
  assert.equal(noPhone.status, 400);
  const badEmail = await h.request('POST', '/api/customers', { user: operator, body: { name: 'Bad', phone: '351-111', email: 'no-es-email' } });
  assert.equal(badEmail.status, 400);

  // Operador puede crear cliente con email opcional y teléfono compartido
  const c1 = await h.request('POST', '/api/customers', {
    user: operator,
    body: { name: 'Estudio Alfa', last_name: '', phone: '351-555000', email: '  Contacto@Alfa.TEST ' }
  });
  assert.equal(c1.status, 201, JSON.stringify(c1.body));
  assert.equal(c1.body.customer.email, 'contacto@alfa.test');
  assert.equal(c1.body.customer.is_active, true);

  // Teléfono compartido permitido sin email
  const c2 = await h.request('POST', '/api/customers', {
    user: operator,
    body: { name: 'Estudio Beta', phone: '351-555000', email: '' }
  });
  assert.equal(c2.status, 201, JSON.stringify(c2.body));
  assert.equal(c2.body.customer.email, null);

  // Duplicado normalizado rechazado (409)
  const dup = await h.request('POST', '/api/customers', {
    user: admin,
    body: { name: 'Otro Alfa', phone: '351-999', email: 'CONTACTO@ALFA.test' }
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.code, 'EMAIL_ALREADY_EXISTS');

  // Altas simultáneas con el mismo email -> una 201 y otra 409 (nunca 500)
  const [rA, rB] = await Promise.all([
    h.request('POST', '/api/customers', { user: admin, body: { name: 'Conc A', phone: '351-101', email: 'Race@Test.local' } }),
    h.request('POST', '/api/customers', { user: operator, body: { name: 'Conc B', phone: '351-102', email: 'race@test.local' } })
  ]);
  const statuses = [rA.status, rB.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  // Operador NO puede editar ni desactivar/reactivar (403)
  const opEdit = await h.request('PUT', `/api/customers/${c1.body.customer.id_customer}`, {
    user: operator,
    body: { name: 'Intento Operador', phone: '351-555000' }
  });
  assert.equal(opEdit.status, 403);

  const opDeact = await h.request('PATCH', `/api/customers/${c1.body.customer.id_customer}/status`, {
    user: operator,
    body: { is_active: false }
  });
  assert.equal(opDeact.status, 403);

  // Operador SÍ puede consultar listado y ficha
  const list = await h.request('GET', '/api/customers?search=Alfa', { user: operator });
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);
  const det = await h.request('GET', `/api/customers/${c1.body.customer.id_customer}`, { user: operator });
  assert.equal(det.status, 200);
  assert.equal(det.body.name, 'Estudio Alfa');
});

test('HU12 / HT-01: preferences conserva claves existentes (tipo) y productos inactivos históricos; separa intereses de compras entregadas', async () => {
  const prodActive = await h.createProduct({ name: 'Banner Activo S3', stock: 10, price: 15000 });
  const prodInactive = await h.createProduct({ name: 'Folleto Viejo S3', stock: 5, price: 4000, active: false });
  const prodOnlyInterest = await h.createProduct({ name: 'Vinilo Interés S3', stock: 5, price: 8000 });

  // Cliente preexistente con clave "tipo": "corporativo"
  const ins = await h.pool.query(
    `INSERT INTO customers (name, last_name, email, phone, preferences)
     VALUES ('Imprenta Sur', '', 'sur@prueba.local', '351-200', '{"tipo":"corporativo"}'::jsonb)
     RETURNING id_customer`
  );
  const idCustomer = ins.rows[0].id_customer;

  // Admin edita preferencias conservando mismo email y clave "tipo"
  const upd = await h.request('PUT', `/api/customers/${idCustomer}`, {
    user: admin,
    body: {
      name: 'Imprenta Sur',
      last_name: '',
      email: 'sur@prueba.local',
      phone: '351-200',
      preferences: {
        favorite_products: [prodOnlyInterest, prodInactive],
        notes: 'Prefiere entregas por la mañana'
      }
    }
  });
  assert.equal(upd.status, 200, JSON.stringify(upd.body));
  assert.equal(upd.body.name_changed, false);
  assert.equal(upd.body.customer.preferences.tipo, 'corporativo');
  assert.deepEqual(upd.body.customer.preferences.favorite_products, [prodOnlyInterest, prodInactive]);

  // Creamos 2 pedidos: uno ENTREGADO y otro PENDIENTE
  const ordDelivered = await h.createOrder(operator, idCustomer, [{ id_product: prodActive, quantity: 2 }]);
  await h.advance(operator, ordDelivered, 'en_diseno');
  await h.advance(operator, ordDelivered, 'en_produccion');
  await h.advance(operator, ordDelivered, 'completado');
  await h.advance(operator, ordDelivered, 'entregado');

  const ordPending = await h.createOrder(operator, idCustomer, [{ id_product: prodActive, quantity: 5 }]);

  // Consultar ficha: separa intereses (favorite_products con producto inactivo) de compras entregadas
  const detail = (await h.request('GET', `/api/customers/${idCustomer}`, { user: operator })).body;
  assert.equal(detail.preferences.tipo, 'corporativo');
  assert.equal(detail.favorite_products.length, 2);
  const favInactive = detail.favorite_products.find(p => p.id_product === prodInactive);
  assert.ok(favInactive && favInactive.is_active === false);

  assert.equal(detail.orders_count, 2);
  assert.equal(detail.delivered_count, 1);
  assert.equal(detail.delivered_orders.length, 1);
  assert.equal(detail.delivered_orders[0].id_order, ordDelivered);
  assert.equal(detail.delivered_orders[0].items.length, 1);
  assert.equal(Number(detail.delivered_orders[0].items[0].quantity), 2);
  // El pedido pendiente NO aparece en compras entregadas
  assert.ok(!detail.delivered_orders.some(o => o.id_order === ordPending));
  assert.equal(detail.delivered_products_summary.length, 1);
  assert.equal(Number(detail.delivered_products_summary[0].total_quantity), 2);

  // Cambiar precio actual del producto y editar el nombre del cliente:
  // el PDF reemitido muestra el nombre nuevo y conserva el precio histórico congelado ($15.000 x 2 = $30.000)
  await h.pool.query('UPDATE products SET price = 99000 WHERE id_product = $1', [prodActive]);
  const rename = await h.request('PUT', `/api/customers/${idCustomer}`, {
    user: admin,
    body: { name: 'Imprenta Sur Renovada', last_name: '', email: 'sur@prueba.local', phone: '351-200' }
  });
  assert.equal(rename.status, 200);
  assert.equal(rename.body.name_changed, true);

  const pdfRes = await h.request('GET', `/api/orders/${ordDelivered}/pdf`, { user: operator });
  assert.equal(pdfRes.status, 200);
  const pdfText = extractPdfText(pdfRes.buffer);
  assert.ok(pdfText.includes('Imprenta Sur Renovada'), 'El PDF reemitido debe reflejar el nombre actualizado');
  assert.ok(pdfText.includes('30.000'), 'El PDF debe conservar el total histórico congelado');
  assert.ok(!pdfText.includes('99.000'), 'El PDF no debe usar el precio nuevo del producto');
});

test('HU12 / HT-01: baja lógica impide nuevas órdenes, permite conservarlo al editar pendiente previa, conserva informes y permite reactivar', async () => {
  const prod = await h.createProduct({ name: 'Tarjeta S3', stock: 20, price: 2500 });
  const cMain = (await h.request('POST', '/api/customers', {
    user: admin, body: { name: 'Cliente Baja S3', phone: '351-777' }
  })).body.customer;
  const cOtherInactive = (await h.request('POST', '/api/customers', {
    user: admin, body: { name: 'Otro Inactivo S3', phone: '351-888' }
  })).body.customer;

  // Orden pendiente previa a la baja del cliente
  const pendingOrderId = await h.createOrder(operator, cMain.id_customer, [{ id_product: prod, quantity: 3 }]);

  // Desactivar ambos clientes (solo Admin)
  assert.equal((await h.request('PATCH', `/api/customers/${cMain.id_customer}/status`, { user: admin, body: { is_active: false } })).status, 200);
  assert.equal((await h.request('PATCH', `/api/customers/${cOtherInactive.id_customer}/status`, { user: admin, body: { is_active: false } })).status, 200);

  // Listado por estado
  const activeOnly = (await h.request('GET', '/api/customers?is_active=true', { user: operator })).body;
  assert.ok(!activeOnly.some(c => c.id_customer === cMain.id_customer));
  const inactiveOnly = (await h.request('GET', '/api/customers?is_active=false', { user: operator })).body;
  assert.ok(inactiveOnly.some(c => c.id_customer === cMain.id_customer));

  // No se puede asignar un cliente inactivo a una orden nueva
  const today = (await h.pool.query("SELECT to_char(CURRENT_DATE, 'YYYY-MM-DD') AS d")).rows[0].d;
  const newOrderBlocked = await h.request('POST', '/api/orders', {
    user: operator,
    body: { id_customer: cMain.id_customer, delivery_date: today, items: [{ id_product: prod, quantity: 1 }] }
  });
  assert.equal(newOrderBlocked.status, 400);
  assert.equal(newOrderBlocked.body.code, 'CUSTOMER_INACTIVE');

  // Sí se puede conservar el MISMO cliente inactivo al editar la orden pendiente previa
  const editKeep = await h.request('PUT', `/api/orders/${pendingOrderId}`, {
    user: operator,
    body: {
      id_customer: cMain.id_customer,
      delivery_date: today,
      observaciones: 'Editada conservando cliente inactivo',
      items: [{ id_product: prod, quantity: 4 }]
    }
  });
  assert.equal(editKeep.status, 200, JSON.stringify(editKeep.body));

  // NO se puede cambiar a OTRO cliente inactivo al editar la orden pendiente
  const editSwitchInactive = await h.request('PUT', `/api/orders/${pendingOrderId}`, {
    user: operator,
    body: {
      id_customer: cOtherInactive.id_customer,
      delivery_date: today,
      items: [{ id_product: prod, quantity: 4 }]
    }
  });
  assert.equal(editSwitchInactive.status, 400);
  assert.equal(editSwitchInactive.body.code, 'CUSTOMER_INACTIVE');

  // Informes conserva al cliente inactivo en opciones y en HU25
  const opts = (await h.request('GET', '/api/reports/options', { user: operator })).body;
  const optCust = opts.customers.find(c => c.id === cMain.id_customer);
  assert.ok(optCust && optCust.is_active === false);
  const hu25 = await h.request('GET', `/api/reports/orders?from=${today}&to=${today}&customer=${cMain.id_customer}`, { user: operator });
  assert.equal(hu25.status, 200);
  assert.equal(hu25.body.rows.length, 1);

  // Reactivar cliente -> vuelve a permitir nuevas órdenes
  assert.equal((await h.request('PATCH', `/api/customers/${cMain.id_customer}/status`, { user: admin, body: { is_active: true } })).status, 200);
  const newOrderOk = await h.request('POST', '/api/orders', {
    user: operator,
    body: { id_customer: cMain.id_customer, delivery_date: today, items: [{ id_product: prod, quantity: 2 }] }
  });
  assert.equal(newOrderOk.status, 201);
});
