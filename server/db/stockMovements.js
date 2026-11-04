// Tipos: alta (stock inicial), carga (ingreso de mercadería), ajuste (conteo físico),
// consumo (pase a producción) y reintegro (cancelación o retroceso de una orden).
// quantity lleva signo: positivo suma stock, negativo descuenta.
const recordProductMovement = (client, { idProduct, type, quantity, previousStock, newStock, reason = null, idOrder = null, userId = null }) =>
  client.query(
    `INSERT INTO product_stock_movements
       (id_product, movement_type, quantity, previous_stock, new_stock, reason, id_order, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [idProduct, type, quantity, previousStock, newStock, reason, idOrder, userId]
  );

module.exports = { recordProductMovement };
