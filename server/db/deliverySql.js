// Regla única de disponibilidad para entrega de una orden Completada (JYF-02).
// Compartida entre Dashboard (routes/dashboard.js) e Informes HU25 (reports/definitions.js),
// replicando exactamente las condiciones de deliveryBlockers() en domain/stock.js:
// una orden Completada puede entregarse solo si no tiene conciliación pendiente,
// no tiene faltantes (pending_qty > 0) y todos sus renglones tienen afectación vigente
// consistente con su cantidad comercial.
//
// Requiere el alias `o` para la tabla orders en la consulta que lo incluye.

const HAS_STOCK_SHORTAGE_SQL = `
  EXISTS (
    SELECT 1 FROM order_stock_lines sl
    WHERE sl.id_order = o.id_order AND sl.pending_qty > 0
  )`;

const HAS_UNREGISTERED_STOCK_SQL = `
  (o.status IN ('en_produccion', 'completado', 'entregado') AND EXISTS (
    SELECT 1
    FROM order_products op
    LEFT JOIN order_stock_lines sl ON sl.id_order_product = op.id_order_product
    WHERE op.id_order = o.id_order
      AND (sl.id_order_product IS NULL OR sl.demand_qty <> op.quantity)
  ))`;

const IS_DELIVERY_BLOCKED_SQL = `
  (o.status = 'completado' AND (
    o.stock_review_required
    OR ${HAS_STOCK_SHORTAGE_SQL}
    OR ${HAS_UNREGISTERED_STOCK_SQL}
  ))`;

const IS_DELIVERABLE_READY_SQL = `
  (o.status = 'completado'
    AND NOT o.stock_review_required
    AND NOT ${HAS_STOCK_SHORTAGE_SQL}
    AND NOT ${HAS_UNREGISTERED_STOCK_SQL})`;

module.exports = {
  HAS_STOCK_SHORTAGE_SQL,
  HAS_UNREGISTERED_STOCK_SQL,
  IS_DELIVERY_BLOCKED_SQL,
  IS_DELIVERABLE_READY_SQL
};
