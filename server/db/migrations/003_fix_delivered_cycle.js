// Migración 003 - Corrección C5 de la revisión de Codex. Correctiva, aditiva e idempotente.
// La 002 (versión aplicada el 05/11/2026) buscaba el inicio del ciclo solo en entradas a En Producción;
// una reactivación directa Cancelado -> Completado heredaba la entrega del ciclo anterior y quedaba
// con delivered_qty > 0 sin entrega en el ciclo nuevo.
//
// Corrige únicamente los renglones identificables sin ambigüedad: orden en Producción o Completado
// (no Entregada) cuyo historial NO registra una entrega posterior al inicio del ciclo vigente según la
// regla compartida (db/cycleSql.js). Solo modifica delivered_qty: no toca saldos, movimientos,
// precios, subtotales ni historial. Las entregas legítimas del ciclo vigente se conservan.
const { DELIVERED_IN_CYCLE_SQL } = require('../cycleSql');

module.exports = {
  id: '003_fix_delivered_cycle',
  description: 'Corrige unidades entregadas heredadas de un ciclo anterior tras reactivar directamente en Completado',
  async up(client) {
    const res = await client.query(`
      UPDATE order_stock_lines sl SET delivered_qty = 0, updated_at = CURRENT_TIMESTAMP
      FROM orders o
      WHERE o.id_order = sl.id_order
        AND sl.delivered_qty > 0
        AND o.status IN ('en_produccion', 'completado')
        AND NOT ${DELIVERED_IN_CYCLE_SQL}
      RETURNING sl.id_order_product, o.order_number
    `);
    return {
      lines_corrected: res.rowCount,
      orders: [...new Set(res.rows.map(r => r.order_number))]
    };
  }
};
