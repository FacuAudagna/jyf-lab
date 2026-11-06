// Migración 001 - Modelo de afectación de stock por orden (corrección del Sprint 4).
// Es aditiva: no borra tablas ni datos y no modifica saldos de productos.
// La ejecuta server/db/migrate.js dentro de una transacción y solo una vez (schema_migrations).

const { toCents } = require('../../domain/qty');

const ACTIVE_STATUSES = ['en_produccion', 'completado', 'entregado'];
const MIGRATION_TAG = 'Migración 001 (corrección de stock)';

const DDL = `
  -- Bases muy antiguas pueden no tener la bitácora de movimientos
  CREATE TABLE IF NOT EXISTS product_stock_movements (
    id_movement SERIAL PRIMARY KEY,
    id_product INT NOT NULL REFERENCES products(id_product),
    movement_type VARCHAR(20) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    previous_stock DECIMAL(10,2) NOT NULL,
    new_stock DECIMAL(10,2) NOT NULL,
    reason TEXT,
    id_order INT REFERENCES orders(id_order) ON DELETE SET NULL,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_product_stock_movements_product
    ON product_stock_movements (id_product, created_at DESC);

  -- Los movimientos existentes quedan identificados como anteriores a la corrección
  ALTER TABLE product_stock_movements ADD COLUMN IF NOT EXISTS legacy BOOLEAN NOT NULL DEFAULT TRUE;
  ALTER TABLE product_stock_movements ALTER COLUMN legacy SET DEFAULT FALSE;
  ALTER TABLE product_stock_movements ADD COLUMN IF NOT EXISTS allocated_qty DECIMAL(10,2);
`;

const DDL_AFTER_CHECK = `
  ALTER TABLE product_stock_movements
    ADD CONSTRAINT product_stock_movements_type_check
    CHECK (movement_type IN ('alta', 'carga', 'ajuste', 'consumo', 'reintegro', 'liberacion', 'cobertura'));
  ALTER TABLE product_stock_movements
    ADD CONSTRAINT product_stock_movements_allocated_check
    CHECK (allocated_qty IS NULL OR allocated_qty >= 0);
  CREATE INDEX IF NOT EXISTS idx_product_stock_movements_date
    ON product_stock_movements (created_at DESC, id_movement DESC);

  ALTER TABLE orders ADD COLUMN IF NOT EXISTS row_version INT NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_review_required BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_review_note TEXT;
  CREATE INDEX IF NOT EXISTS idx_orders_creation_date ON orders (creation_date);
  CREATE INDEX IF NOT EXISTS idx_orders_delivery_date ON orders (delivery_date, id_order);

  CREATE TABLE IF NOT EXISTS order_stock_lines (
    id_order_product INT PRIMARY KEY REFERENCES order_products(id_order_product) ON DELETE RESTRICT,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_product INT NOT NULL REFERENCES products(id_product),
    demand_qty DECIMAL(10,2) NOT NULL DEFAULT 0,
    backed_qty DECIMAL(10,2) NOT NULL DEFAULT 0,
    pending_qty DECIMAL(10,2) NOT NULL DEFAULT 0,
    conserved_qty DECIMAL(10,2) NOT NULL DEFAULT 0,
    pending_since TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT order_stock_lines_unique_product UNIQUE (id_order, id_product),
    CONSTRAINT order_stock_lines_nonnegative CHECK (
      demand_qty >= 0 AND backed_qty >= 0 AND pending_qty >= 0 AND conserved_qty >= 0
    ),
    CONSTRAINT order_stock_lines_demand_explained CHECK (backed_qty + pending_qty = demand_qty),
    CONSTRAINT order_stock_lines_conserved_outside_cycle CHECK (demand_qty = 0 OR conserved_qty = 0),
    CONSTRAINT order_stock_lines_pending_since CHECK (pending_qty = 0 OR pending_since IS NOT NULL)
  );
  CREATE INDEX IF NOT EXISTS idx_order_stock_lines_pending
    ON order_stock_lines (id_product, pending_since, id_order_product) WHERE pending_qty > 0;

  CREATE TABLE IF NOT EXISTS order_stock_events (
    id_event SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_order_product INT REFERENCES order_products(id_order_product) ON DELETE SET NULL,
    id_product INT REFERENCES products(id_product),
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN (
      'afectacion', 'reutilizacion', 'faltante', 'cobertura', 'devolucion', 'conservacion',
      'descarte', 'liberacion', 'conciliacion', 'revision', 'devolucion_declarada'
    )),
    quantity DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    id_movement INT REFERENCES product_stock_movements(id_movement) ON DELETE SET NULL,
    operation_key VARCHAR(80),
    notes TEXT,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_order_stock_events_order ON order_stock_events (id_order, id_event);

  CREATE TABLE IF NOT EXISTS stock_operations (
    operation_key VARCHAR(80) PRIMARY KEY,
    id_order INT REFERENCES orders(id_order) ON DELETE CASCADE,
    operation_type VARCHAR(40) NOT NULL,
    response JSONB NOT NULL,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`;

// Quita la restricción anterior de tipos (su nombre lo generó PostgreSQL) para ampliarla
const dropOldTypeChecks = async (client) => {
  const res = await client.query(`
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'product_stock_movements'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%movement_type%'
  `);
  for (const row of res.rows) {
    await client.query(`ALTER TABLE product_stock_movements DROP CONSTRAINT "${row.conname.replace(/"/g, '""')}"`);
  }
};

// Reconstruye la afectación de órdenes anteriores solo con evidencia inequívoca.
// En cualquier otro caso marca la orden para conciliación por un administrador.
const reconstructLegacyOrders = async (client) => {
  const orders = (await client.query('SELECT id_order, order_number, status FROM orders ORDER BY id_order')).rows;
  const summary = { reconstructed: [], review: [] };

  for (const order of orders) {
    const lines = (await client.query(
      'SELECT id_order_product, id_product, quantity FROM order_products WHERE id_order = $1 ORDER BY id_order_product',
      [order.id_order]
    )).rows;
    const isActive = ACTIVE_STATUSES.includes(order.status);
    const reasons = [];
    const reconstructed = [];

    const productIds = lines.map(l => l.id_product);
    if (new Set(productIds).size !== productIds.length) {
      reasons.push('la orden tiene renglones repetidos del mismo producto');
    }

    for (const line of lines) {
      const movs = (await client.query(`
        SELECT movement_type, quantity, previous_stock
        FROM product_stock_movements
        WHERE id_order = $1 AND id_product = $2
        ORDER BY created_at ASC, id_movement ASC
      `, [order.id_order, line.id_product])).rows;
      const qty = toCents(line.quantity);
      const net = movs.reduce((acc, m) => acc + toCents(m.quantity), 0);

      if (isActive) {
        const last = movs[movs.length - 1];
        const unequivocal = last
          && last.movement_type === 'consumo'
          && toCents(last.quantity) === -qty
          && net === -qty
          && toCents(last.previous_stock) >= qty;
        if (unequivocal) {
          reconstructed.push(line);
        } else if (movs.length === 0) {
          reasons.push(`sin movimientos registrados para el producto ${line.id_product}`);
        } else {
          reasons.push(`movimientos del producto ${line.id_product} no permiten determinar cobertura`);
        }
      } else if (net !== 0) {
        reasons.push(`el producto ${line.id_product} tiene un descuento neto sin reintegrar`);
      }
    }

    if (reasons.length > 0) {
      const note = `${MIGRATION_TAG}: requiere conciliación (${reasons.join('; ')}).`;
      await client.query(
        'UPDATE orders SET stock_review_required = TRUE, stock_review_note = $1 WHERE id_order = $2',
        [note, order.id_order]
      );
      await client.query(
        `INSERT INTO order_stock_events (id_order, event_type, quantity, notes) VALUES ($1, 'revision', 0, $2)`,
        [order.id_order, note]
      );
      summary.review.push(order.order_number);
      continue;
    }

    for (const line of reconstructed) {
      await client.query(`
        INSERT INTO order_stock_lines (id_order_product, id_order, id_product, demand_qty, backed_qty, pending_qty)
        VALUES ($1, $2, $3, $4, $4, 0)
        ON CONFLICT (id_order_product) DO NOTHING
      `, [line.id_order_product, order.id_order, line.id_product, line.quantity]);
      await client.query(`
        INSERT INTO order_stock_events (id_order, id_order_product, id_product, event_type, quantity, notes)
        VALUES ($1, $2, $3, 'conciliacion', $4, $5)
      `, [order.id_order, line.id_order_product, line.id_product, line.quantity,
        `${MIGRATION_TAG}: reconstruido desde un consumo registrado con saldo previo suficiente.`]);
    }
    if (reconstructed.length > 0) summary.reconstructed.push(order.order_number);
  }
  return summary;
};

module.exports = {
  id: '001_stock_allocation',
  description: 'Afectación de stock por orden, faltantes, conservación, auditoría e idempotencia',
  async up(client) {
    await client.query(DDL);
    await dropOldTypeChecks(client);
    await client.query(DDL_AFTER_CHECK);
    return reconstructLegacyOrders(client);
  }
};
