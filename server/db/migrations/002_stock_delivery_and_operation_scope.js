// Migración 002 - Correcciones de la revisión de Codex (C1, C3, C4). Aditiva e idempotente.
//  C1: delivered_qty por renglón = unidades entregadas al cliente en el ciclo vigente que todavía
//      no volvieron declaradamente al taller (persiste aunque la orden retroceda desde Entregado).
//  C2/C3: alcance y huella de cada operación idempotente (orden o producto, tipo, actor, contenido).
//  C4: los renglones repetidos de datos anteriores pueden tener afectación propia (sin unicidad por producto).

// Una orden fue entregada en su ciclo de producción vigente si hay un pase a Entregado posterior
// al último ingreso a producción que inició un ciclo (desde En Diseño o desde Cancelado).
const DELIVERED_IN_CYCLE_SQL = `
  EXISTS (
    SELECT 1 FROM order_status_history h
    WHERE h.id_order = o.id_order AND h.new_status = 'entregado'
      AND h.id_history > COALESCE((
        SELECT MAX(h2.id_history) FROM order_status_history h2
        WHERE h2.id_order = o.id_order AND h2.new_status = 'en_produccion'
          AND (h2.previous_status IS NULL OR h2.previous_status IN ('en_diseno', 'cancelado', 'pendiente'))
      ), 0)
  )`;

module.exports = {
  id: '002_stock_delivery_and_operation_scope',
  description: 'Unidades entregadas por renglón, alcance de operaciones idempotentes y renglones históricos repetidos',
  DELIVERED_IN_CYCLE_SQL,
  async up(client) {
    await client.query(`
      ALTER TABLE order_stock_lines ADD COLUMN IF NOT EXISTS delivered_qty DECIMAL(10,2) NOT NULL DEFAULT 0;
      ALTER TABLE order_stock_lines DROP CONSTRAINT IF EXISTS order_stock_lines_delivered_check;
      ALTER TABLE order_stock_lines ADD CONSTRAINT order_stock_lines_delivered_check
        CHECK (delivered_qty >= 0 AND delivered_qty <= backed_qty);
      ALTER TABLE order_stock_lines DROP CONSTRAINT IF EXISTS order_stock_lines_unique_product;
      CREATE INDEX IF NOT EXISTS idx_order_stock_lines_order_product ON order_stock_lines (id_order, id_product);

      ALTER TABLE stock_operations ADD COLUMN IF NOT EXISTS scope_type VARCHAR(20);
      ALTER TABLE stock_operations ADD COLUMN IF NOT EXISTS scope_id INT;
      ALTER TABLE stock_operations ADD COLUMN IF NOT EXISTS request_fingerprint VARCHAR(64);
    `);
    // Operaciones ya guardadas: alcance de orden (era el único uso). Sin huella: no se reproducen.
    await client.query(`
      UPDATE stock_operations SET scope_type = 'order', scope_id = id_order
      WHERE scope_type IS NULL AND id_order IS NOT NULL
    `);
    // Renglones de órdenes entregadas en su ciclo vigente: sus unidades están con el cliente
    const res = await client.query(`
      UPDATE order_stock_lines sl SET delivered_qty = sl.backed_qty
      FROM orders o
      WHERE o.id_order = sl.id_order
        AND sl.demand_qty > 0 AND sl.delivered_qty = 0
        AND o.status IN ('en_produccion', 'completado', 'entregado')
        AND (o.status = 'entregado' OR ${DELIVERED_IN_CYCLE_SQL})
      RETURNING sl.id_order
    `);
    return { lines_marked_delivered: res.rowCount };
  }
};
