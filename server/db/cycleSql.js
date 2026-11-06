// Regla única del ciclo de producción vigente, compartida por migraciones y conciliación (C5).
//
// Un ciclo comienza en la última transición que ENTRA al conjunto con stock afectado
// (En Producción, Completado, Entregado) desde un estado fuera de él (Pendiente, En Diseño,
// Cancelado o alta sin estado previo). Así una reactivación directa Cancelado -> Completado
// inicia un ciclo nuevo. Los retrocesos internos (Entregado -> Completado, Completado ->
// En Producción) pertenecen al mismo ciclo.
//
// Requiere el alias `o` para la tabla orders en la consulta que lo incluye.

const AFFECTED_STATUSES_SQL = "('en_produccion', 'completado', 'entregado')";

const CYCLE_START_ID_SQL = `
  COALESCE((
    SELECT MAX(hc.id_history) FROM order_status_history hc
    WHERE hc.id_order = o.id_order
      AND hc.new_status IN ${AFFECTED_STATUSES_SQL}
      AND (hc.previous_status IS NULL OR hc.previous_status NOT IN ${AFFECTED_STATUSES_SQL})
  ), 0)`;

// La orden fue entregada dentro de su ciclo vigente
const DELIVERED_IN_CYCLE_SQL = `
  EXISTS (
    SELECT 1 FROM order_status_history hd
    WHERE hd.id_order = o.id_order AND hd.new_status = 'entregado'
      AND hd.id_history > ${CYCLE_START_ID_SQL}
  )`;

module.exports = { AFFECTED_STATUSES_SQL, CYCLE_START_ID_SQL, DELIVERED_IN_CYCLE_SQL };
