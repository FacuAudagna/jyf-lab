import { formatQty } from './format';
import { parseQtyField } from './stockLabels';

// Valida una distribución por renglón. Cada renglón tiene un objetivo (target en centésimos):
// exact = la suma debe igualarlo; max = no puede superarlo. Devuelve { valid, errors, payload }.
export const validateDistribution = (lines, fields, values, { mode = 'exact', perField } = {}) => {
  const errors = {};
  const payload = [];
  for (const line of lines) {
    const row = values[line.id_order_product] || {};
    const parsed = {};
    let rowError = null;
    for (const field of fields) {
      const cents = parseQtyField(row[field.key]);
      if (cents === null) {
        rowError = rowError || 'Completá todas las cantidades (usá 0 si no corresponde).';
      } else if (Number.isNaN(cents)) {
        rowError = `${field.label}: ingresá un número de hasta dos decimales, sin signo.`;
      }
      parsed[field.key] = Number.isNaN(cents) || cents === null ? 0 : cents;
    }
    const total = Object.values(parsed).reduce((a, b) => a + b, 0);
    if (!rowError && mode === 'exact' && total !== line.target) {
      rowError = `La suma es ${formatQty(total / 100)} y debe ser ${formatQty(line.target / 100)} ${line.unit}.`;
    }
    if (!rowError && mode === 'max' && total > line.target) {
      rowError = `No puede superar ${formatQty(line.target / 100)} ${line.unit}.`;
    }
    if (!rowError && perField) rowError = perField(line, parsed);
    if (rowError) errors[line.id_order_product] = rowError;
    payload.push({
      id_order_product: line.id_order_product,
      ...Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, (v / 100).toFixed(2)]))
    });
  }
  return { valid: Object.keys(errors).length === 0, errors, payload };
};
