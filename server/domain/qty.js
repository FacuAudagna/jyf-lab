// Cantidades e importes con dos decimales exactos.
// Se operan como centésimos enteros para evitar acumulaciones de error de punto flotante.

const MAX_CENTS = 9999999999; // NUMERIC(10,2): hasta 99.999.999,99
const QTY_PATTERN = /^\d+(\.\d{1,2})?$/;

class QtyError extends Error {
  constructor(message) {
    super(message);
    this.code = 'INVALID_QUANTITY';
  }
}

// Convierte un valor recibido del cliente a centésimos. Rechaza NaN, infinitos,
// negativos, notación exponencial y más de dos decimales.
const parseQtyInput = (value, label = 'La cantidad', { allowZero = true } = {}) => {
  if (value === null || value === undefined || value === '') {
    throw new QtyError(`${label} es obligatoria.`);
  }
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new QtyError(`${label} debe ser un número.`);
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new QtyError(`${label} debe ser un número finito.`);
  }
  let text = typeof value === 'number' ? String(value) : value.trim();
  if (typeof value === 'number' && /e/i.test(text)) {
    throw new QtyError(`${label} tiene un formato no admitido.`);
  }
  if (text.startsWith('-')) {
    throw new QtyError(`${label} no puede ser negativa.`);
  }
  if (!QTY_PATTERN.test(text)) {
    throw new QtyError(`${label} debe ser un número con hasta dos decimales.`);
  }
  const cents = toCents(text);
  if (cents > MAX_CENTS) throw new QtyError(`${label} supera el máximo admitido.`);
  if (!allowZero && cents === 0) throw new QtyError(`${label} debe ser mayor a cero.`);
  return cents;
};

// Valor NUMERIC devuelto por PostgreSQL (string) o número a centésimos exactos.
const toCents = (value) => {
  if (value === null || value === undefined) return 0;
  const text = String(value).trim();
  const negative = text.startsWith('-');
  const [intPart, decPart = ''] = text.replace(/^[-+]/, '').split('.');
  const cents = parseInt(intPart || '0', 10) * 100 + parseInt((decPart + '00').slice(0, 2), 10);
  if (!Number.isSafeInteger(cents)) throw new QtyError('Cantidad fuera de rango.');
  return negative ? -cents : cents;
};

// Centésimos a texto decimal apto para PostgreSQL y JSON ("-2.50").
const fromCents = (cents) => {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  return `${negative ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
};

// Número JS para respuestas que el frontend ya consume como número.
const centsToNumber = (cents) => cents / 100;

module.exports = { parseQtyInput, toCents, fromCents, centsToNumber, QtyError, MAX_CENTS };
