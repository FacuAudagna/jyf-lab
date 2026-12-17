// Dominio de consumo explícito de insumos por orden (HU15 B1).
//
// Reglas:
// - Solo el administrador puede registrar consumos, y únicamente mientras la orden está EN PRODUCCIÓN.
// - Se ejecuta dentro de la transacción con mutex de inventario (stock.beginStockTransaction),
//   orden bloqueada (FOR UPDATE), control de versión optimista e idempotencia (stock_operations).
// - Valida cantidades positivas (hasta 2 decimales), consolida/suma por insumo, bloquea insumos
//   en orden determinista (ORDER BY id_supply FOR UPDATE), rechaza inactivos o stock insuficiente
//   sin dejar cambios parciales, descuenta supplies.current_stock e inserta en order_supplies
//   congelando el costo unitario vigente (unit_cost_applied).

const { toCents, fromCents, parseQtyInput, centsToNumber, MAX_CENTS } = require('./qty');
const { DomainError } = require('./errors');
const { fmt } = require('./stock');

const lineCostCents = (qtyCents, unitCostCents) =>
  Number((BigInt(qtyCents) * BigInt(unitCostCents) + 50n) / 100n);

const registerOrderSuppliesConsumption = async (client, order, { userId, items, notes, opKey = null }) => {
  if (order.status !== 'en_produccion') {
    throw new DomainError(
      409,
      'ORDER_NOT_IN_PRODUCTION',
      `Solo se puede registrar consumo de insumos cuando la orden está EN PRODUCCIÓN (estado actual: ${order.status}).`
    );
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new DomainError(400, 'INVALID_CONSUMPTION', 'Indicá al menos un insumo utilizado.');
  }

  // Validar cada ítem y consolidar cantidades repetidas del mismo insumo antes de verificar stock
  const consolidated = new Map();
  const orderOfIds = [];
  for (const entry of items) {
    const idSupply = Number(entry?.id_supply);
    if (!Number.isInteger(idSupply) || idSupply <= 0) {
      throw new DomainError(400, 'INVALID_CONSUMPTION', 'Cada renglón debe indicar un insumo válido.');
    }
    const qtyCents = parseQtyInput(entry?.quantity, 'La cantidad utilizada', { allowZero: false });
    const prev = consolidated.get(idSupply) || 0;
    const nextTotal = prev + qtyCents;
    if (nextTotal > MAX_CENTS) {
      throw new DomainError(400, 'INVALID_QTY', 'La cantidad total para un insumo supera el máximo admitido.');
    }
    if (!consolidated.has(idSupply)) orderOfIds.push(idSupply);
    consolidated.set(idSupply, nextTotal);
  }

  const lockIds = [...consolidated.keys()].sort((a, b) => a - b);
  const suppliesRes = await client.query(`
    SELECT id_supply, name, unit_of_measurement, current_stock, minimum_stock, unit_cost, is_active
    FROM supplies
    WHERE id_supply = ANY($1::int[])
    ORDER BY id_supply
    FOR UPDATE
  `, [lockIds]);

  const supplyMap = new Map(suppliesRes.rows.map(s => [s.id_supply, s]));

  // Validar existencia, vigencia y stock suficiente ANTES de escribir ningún cambio
  const insufficient = [];
  for (const idSupply of orderOfIds) {
    const s = supplyMap.get(idSupply);
    if (!s) {
      throw new DomainError(400, 'SUPPLY_NOT_FOUND', `El insumo con ID ${idSupply} no existe.`);
    }
    if (!s.is_active) {
      throw new DomainError(400, 'SUPPLY_INACTIVE', `El insumo "${s.name}" está inactivo y no puede consumirse.`);
    }
    const requestedCents = consolidated.get(idSupply);
    const availableCents = toCents(s.current_stock);
    if (requestedCents > availableCents) {
      insufficient.push({
        id_supply: s.id_supply,
        name: s.name,
        unit: s.unit_of_measurement || 'unid.',
        current_stock: centsToNumber(availableCents),
        requested: centsToNumber(requestedCents),
        missing: centsToNumber(requestedCents - availableCents)
      });
    }
  }

  if (insufficient.length > 0) {
    const detail = insufficient
      .map(it => `${it.name} (disponible: ${fmt(toCents(it.current_stock))} ${it.unit}, solicitado: ${fmt(toCents(it.requested))} ${it.unit})`)
      .join('; ');
    throw new DomainError(
      409,
      'INSUFFICIENT_SUPPLY_STOCK',
      `Stock insuficiente de insumos: ${detail}. No se aplicaron cambios.`,
      { insufficient }
    );
  }

  const cleanNotes = typeof notes === 'string' && notes.trim() ? notes.trim() : null;
  const consumedItems = [];
  const criticalSupplies = [];
  let totalCostCents = 0;

  for (const idSupply of orderOfIds) {
    const s = supplyMap.get(idSupply);
    const qtyCents = consolidated.get(idSupply);
    const prevStockCents = toCents(s.current_stock);
    const newStockCents = prevStockCents - qtyCents;
    const minStockCents = toCents(s.minimum_stock);
    const unitCostCents = toCents(s.unit_cost);
    const subCents = lineCostCents(qtyCents, unitCostCents);
    totalCostCents += subCents;

    await client.query(`
      UPDATE supplies
      SET current_stock = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id_supply = $3
    `, [fromCents(newStockCents), userId, idSupply]);

    const ins = await client.query(`
      INSERT INTO order_supplies (id_order, id_supply, quantity, unit_cost_applied, created_by, operation_key, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id_order_supply, created_at
    `, [order.id_order, idSupply, fromCents(qtyCents), fromCents(unitCostCents), userId, opKey, cleanNotes]);

    const unit = s.unit_of_measurement || 'unid.';
    consumedItems.push({
      id_order_supply: ins.rows[0].id_order_supply,
      id_supply: idSupply,
      name: s.name,
      unit,
      quantity: centsToNumber(qtyCents),
      previous_stock: centsToNumber(prevStockCents),
      new_stock: centsToNumber(newStockCents),
      unit_cost_applied: centsToNumber(unitCostCents),
      subtotal: centsToNumber(subCents),
      notes: cleanNotes,
      created_at: ins.rows[0].created_at
    });

    if (newStockCents <= minStockCents) {
      criticalSupplies.push({
        id_supply: idSupply,
        name: s.name,
        unit,
        current_stock: centsToNumber(newStockCents),
        minimum_stock: centsToNumber(minStockCents)
      });
    }
  }

  return {
    consumedItems,
    totalCost: centsToNumber(totalCostCents),
    criticalSupplies,
    notes: cleanNotes
  };
};

module.exports = {
  registerOrderSuppliesConsumption,
  lineCostCents
};
