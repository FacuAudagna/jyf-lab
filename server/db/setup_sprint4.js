require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('./pool');

async function migrateAndSeed() {
  const client = await pool.connect();
  try {
    console.log('Iniciando migración y seed para Sprint 4...');
    await client.query('BEGIN');

    // 1. Crear tabla de Productos si no existe
    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id_product SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        unit_of_measurement VARCHAR(20) DEFAULT 'unid.',
        price DECIMAL(15,2) NOT NULL DEFAULT 0,
        current_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
        minimum_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Extender tabla de Pedidos (orders) si faltan columnas
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='order_number') THEN
          ALTER TABLE orders ADD COLUMN order_number VARCHAR(20) UNIQUE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='delivery_date') THEN
          ALTER TABLE orders ADD COLUMN delivery_date DATE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='cancellation_reason') THEN
          ALTER TABLE orders ADD COLUMN cancellation_reason TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='created_by') THEN
          ALTER TABLE orders ADD COLUMN created_by INT REFERENCES users(id_user);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='updated_by') THEN
          ALTER TABLE orders ADD COLUMN updated_by INT REFERENCES users(id_user);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='updated_at') THEN
          ALTER TABLE orders ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
        END IF;
      END $$;
    `);

    // 3. Crear tabla relacional order_products si no existe
    await client.query(`
      CREATE TABLE IF NOT EXISTS order_products (
        id_order_product SERIAL PRIMARY KEY,
        id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
        id_product INT NOT NULL REFERENCES products(id_product),
        quantity DECIMAL(10,2) NOT NULL,
        unit_price_applied DECIMAL(15,2) NOT NULL,
        subtotal DECIMAL(15,2) NOT NULL
      );
    `);

    // 4. Crear tabla de historial de estados (order_status_history)
    await client.query(`
      CREATE TABLE IF NOT EXISTS order_status_history (
        id_history SERIAL PRIMARY KEY,
        id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
        previous_status VARCHAR(30),
        new_status VARCHAR(30) NOT NULL,
        notes TEXT,
        created_by INT REFERENCES users(id_user),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Obtener un usuario de referencia para auditoría (creador inicial)
    const userRes = await client.query('SELECT id_user FROM users ORDER BY id_user ASC LIMIT 1');
    const defaultUserId = userRes.rows.length > 0 ? userRes.rows[0].id_user : null;

    // 5. Poblar clientes iniciales si no existen
    const customersCount = await client.query('SELECT COUNT(*) FROM customers');
    if (parseInt(customersCount.rows[0].count) === 0) {
      console.log('Insertando clientes iniciales...');
      await client.query(`
        INSERT INTO customers (name, last_name, email, phone, birth_date, preferences)
        VALUES 
          ('Estudio Creativo', '', 'contacto@estudiocreativo.com', '+54 9 351 456-7890', '1990-05-12', '{"tipo": "corporativo"}'),
          ('GraficArte S.R.L.', '', 'ventas@graficarte.com.ar', '+54 9 351 765-4321', '1985-11-20', '{"tipo": "corporativo"}'),
          ('Mariana', 'Gómez', 'mariana.gomez@gmail.com', '+54 9 351 234-5678', '1992-08-15', '{"tipo": "particular"}'),
          ('Imprenta Central', '', 'info@imprentacentral.com', '+54 9 351 890-1234', '1988-03-02', '{"tipo": "corporativo"}'),
          ('Distribuidora Sur', '', 'pedidos@distribuidorasur.com', '+54 9 351 987-6543', '1979-09-25', '{"tipo": "corporativo"}');
      `);
    }

    // 6. Poblar productos del catálogo si no existen
    const productsCount = await client.query('SELECT COUNT(*) FROM products');
    if (parseInt(productsCount.rows[0].count) === 0) {
      console.log('Insertando productos de imprenta en catálogo...');
      await client.query(`
        INSERT INTO products (name, unit_of_measurement, price, current_stock, minimum_stock, is_active, description)
        VALUES
          ('Banner Roll-Up 0.85x2.00m', 'unid.', 35000.00, 5.00, 2.00, TRUE, 'Estructura de aluminio autoenrollable con lona frontlit 440g HD.'),
          ('Tarjetas Personales x 1000', 'pack', 18500.00, 12.00, 3.00, TRUE, 'Impresión full color frente y dorso en ilustración 350g con polipropileno mate.'),
          ('Folletos A5 Full Color x500', 'pack', 24000.00, 8.00, 2.00, TRUE, 'Papel ilustración brillante 150g, corte recto y empaquetado.'),
          ('Talonarios AFIP A5 Duplicado', 'unid.', 12000.00, 15.00, 5.00, TRUE, 'Talonarios oficiales 50x2 químico numerados y puntillados.'),
          ('Vinilo Microperforado m2', 'm2', 28000.00, 20.00, 5.00, TRUE, 'Vinilo para vidrieras y vehículos con paso de luz y filtro UV.'),
          ('Cuadernos Corporativos A5 x 50', 'pack', 45000.00, 4.00, 2.00, TRUE, 'Tapa dura personalizada full color, espiral doble alambre y 80 hojas rayadas.');
      `);
    }

    // 7. Poblar órdenes iniciales de prueba si no existen
    const ordersCount = await client.query('SELECT COUNT(*) FROM orders');
    if (parseInt(ordersCount.rows[0].count) === 0) {
      console.log('Insertando órdenes iniciales representativas del taller...');
      const customers = (await client.query('SELECT id_customer, name FROM customers')).rows;
      const products = (await client.query('SELECT id_product, name, price FROM products')).rows;

      const getCustId = (name) => customers.find(c => c.name.toLowerCase().includes(name.toLowerCase()))?.id_customer || customers[0].id_customer;
      const getProd = (name) => products.find(p => p.name.toLowerCase().includes(name.toLowerCase())) || products[0];

      // Orden ORD-00098 (Entregado)
      const ord98 = await client.query(`
        INSERT INTO orders (order_number, id_customer, creation_date, delivery_date, status, total_budgeted, observaciones, created_by)
        VALUES ('ORD-00098', $1, '2026-08-28 10:00:00', '2026-09-02', 'entregado', 76000.00, 'Entrega en sucursal central.', $2)
        RETURNING id_order;
      `, [getCustId('Distribuidora Sur'), defaultUserId]);
      const id98 = ord98.rows[0].id_order;
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES 
          ($1, $2, 2.00, 28000.00, 56000.00),
          ($1, $3, 1.00, 20000.00, 20000.00);
      `, [id98, getProd('Vinilo Microperforado').id_product, getProd('Tarjetas Personales').id_product]);
      await client.query(`
        INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by, created_at)
        VALUES 
          ($1, NULL, 'pendiente', 'Orden generada.', $2, '2026-08-28 10:00:00'),
          ($1, 'pendiente', 'en_diseno', 'Diseño enviado a revisión.', $2, '2026-08-29 09:00:00'),
          ($1, 'en_diseno', 'en_produccion', 'Aprobado por cliente, impreso.', $2, '2026-08-30 14:00:00'),
          ($1, 'en_produccion', 'completado', 'Terminación y corte listos.', $2, '2026-09-01 16:30:00'),
          ($1, 'completado', 'entregado', 'Retirado por comisionista.', $2, '2026-09-02 11:00:00');
      `, [id98, defaultUserId]);

      // Orden ORD-00101 (Completado)
      const ord101 = await client.query(`
        INSERT INTO orders (order_number, id_customer, creation_date, delivery_date, status, total_budgeted, observaciones, created_by)
        VALUES ('ORD-00101', $1, '2026-09-01 11:15:00', '2026-09-04', 'completado', 18500.00, 'Papelería con laca sectorizada UV.', $2)
        RETURNING id_order;
      `, [getCustId('Imprenta Central'), defaultUserId]);
      const id101 = ord101.rows[0].id_order;
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES ($1, $2, 1.00, 18500.00, 18500.00);
      `, [id101, getProd('Tarjetas Personales').id_product]);
      await client.query(`
        INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by, created_at)
        VALUES 
          ($1, NULL, 'pendiente', 'Orden recibida en mostrador.', $2, '2026-09-01 11:15:00'),
          ($1, 'pendiente', 'en_diseno', 'Ajuste de demasías y líneas de corte.', $2, '2026-09-02 10:00:00'),
          ($1, 'en_diseno', 'en_produccion', 'En guillotinado.', $2, '2026-09-03 08:30:00'),
          ($1, 'en_produccion', 'completado', 'Empaquetado listo para entrega.', $2, '2026-09-04 12:00:00');
      `, [id101, defaultUserId]);

      // Orden ORD-00102 (En Producción)
      const ord102 = await client.query(`
        INSERT INTO orders (order_number, id_customer, creation_date, delivery_date, status, total_budgeted, observaciones, created_by)
        VALUES ('ORD-00102', $1, '2026-09-03 16:20:00', '2026-09-06', 'en_produccion', 94200.00, 'Urgente para evento corporativo el fin de semana.', $2)
        RETURNING id_order;
      `, [getCustId('Mariana'), defaultUserId]);
      const id102 = ord102.rows[0].id_order;
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES 
          ($1, $2, 2.00, 35000.00, 70000.00),
          ($1, $3, 1.00, 24200.00, 24200.00);
      `, [id102, getProd('Banner Roll-Up').id_product, getProd('Folletos A5').id_product]);
      await client.query(`
        INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by, created_at)
        VALUES 
          ($1, NULL, 'pendiente', 'Seña del 50% abonada.', $2, '2026-09-03 16:20:00'),
          ($1, 'pendiente', 'en_diseno', 'Prueba de color enviada a WhatsApp.', $2, '2026-09-04 11:00:00'),
          ($1, 'en_diseno', 'en_produccion', 'Diseño aprobado, imprimiendo en plotter Roland.', $2, '2026-09-05 09:30:00');
      `, [id102, defaultUserId]);

      // Orden ORD-00103 (En Diseño)
      const ord103 = await client.query(`
        INSERT INTO orders (order_number, id_customer, creation_date, delivery_date, status, total_budgeted, observaciones, created_by)
        VALUES ('ORD-00103', $1, '2026-09-04 09:00:00', '2026-09-08', 'en_diseno', 32100.00, 'Rediseño de logotipo vectorial para talonarios.', $2)
        RETURNING id_order;
      `, [getCustId('GraficArte'), defaultUserId]);
      const id103 = ord103.rows[0].id_order;
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES ($1, $2, 2.00, 16050.00, 32100.00);
      `, [id103, getProd('Talonarios AFIP').id_product]);
      await client.query(`
        INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by, created_at)
        VALUES 
          ($1, NULL, 'pendiente', 'Cliente envió boceto en PDF.', $2, '2026-09-04 09:00:00'),
          ($1, 'pendiente', 'en_diseno', 'Vectorizando isotipo y adaptando a formato AFIP.', $2, '2026-09-04 14:00:00');
      `, [id103, defaultUserId]);

      // Orden ORD-00104 (Pendiente - Coincide con HU20 / HU21)
      const ord104 = await client.query(`
        INSERT INTO orders (order_number, id_customer, creation_date, delivery_date, status, total_budgeted, observaciones, created_by)
        VALUES ('ORD-00104', $1, '2026-09-05 10:30:00', '2026-09-10', 'pendiente', 136500.00, 'Cartelería y papelería corporativa para inauguración de sucursal.', $2)
        RETURNING id_order;
      `, [getCustId('Estudio Creativo'), defaultUserId]);
      const id104 = ord104.rows[0].id_order;
      await client.query(`
        INSERT INTO order_products (id_order, id_product, quantity, unit_price_applied, subtotal)
        VALUES 
          ($1, $2, 2.00, 35000.00, 70000.00),
          ($1, $3, 1.00, 18500.00, 18500.00),
          ($1, $4, 2.00, 24000.00, 48000.00);
      `, [id104, getProd('Banner Roll-Up').id_product, getProd('Tarjetas Personales').id_product, getProd('Folletos A5').id_product]);
      await client.query(`
        INSERT INTO order_status_history (id_order, previous_status, new_status, notes, created_by, created_at)
        VALUES ($1, NULL, 'pendiente', 'Orden dada de alta por operador.', $2, '2026-09-05 10:30:00');
      `, [id104, defaultUserId]);
    }

    await client.query('COMMIT');
    console.log('Migración y seed de Sprint 4 completados exitosamente.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error durante la migración de Sprint 4:', err);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
}

migrateAndSeed();
