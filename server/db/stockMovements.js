// Bitácora de cambios del saldo disponible neto de productos (products.current_stock).
// Tipos:
//   alta        stock inicial al registrar el producto
//   carga       ingreso real de mercadería
//   ajuste      conteo de unidades libres (puede ser de variación cero)
//   consumo     afectación a una orden al entrar en producción (incluye la parte sin cobertura)
//   reintegro   unidades físicas reutilizables devueltas al stock general
//   liberacion  cierre de un compromiso sin cobertura (faltante): no son unidades físicas
//   cobertura   asignación de unidades libres a un faltante: sin cambio de saldo (quantity 0, allocated_qty > 0)
// quantity lleva signo: positivo suma al saldo, negativo descuenta. Devuelve el id del movimiento.
const recordProductMovement = async (client, {
  idProduct, type, quantity, previousStock, newStock, reason = null, idOrder = null, userId = null, allocatedQty = null
}) => {
  const res = await client.query(
    `INSERT INTO product_stock_movements
       (id_product, movement_type, quantity, previous_stock, new_stock, reason, id_order, created_by, allocated_qty)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id_movement`,
    [idProduct, type, quantity, previousStock, newStock, reason, idOrder, userId, allocatedQty]
  );
  return res.rows[0].id_movement;
};

module.exports = { recordProductMovement };
