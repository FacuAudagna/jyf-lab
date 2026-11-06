// Formato argentino para informes y PDF, a partir de valores NUMERIC (texto) sin pasar por flotantes.

const groupThousands = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const splitDecimal = (value) => {
  const text = String(value ?? '0').trim();
  const negative = text.startsWith('-');
  const [intPart, decPart = ''] = text.replace(/^[-+]/, '').split('.');
  return { negative, intPart: intPart.replace(/^0+(?=\d)/, '') || '0', decPart };
};

// 174800.5 -> "$ 174.800,50"
const formatMoney = (value) => {
  const { negative, intPart, decPart } = splitDecimal(value);
  const dec = (decPart + '00').slice(0, 2);
  return `${negative ? '-' : ''}$ ${groupThousands(intPart)},${dec}`;
};

// Cantidad con hasta dos decimales, sin ceros finales: "-2", "1.234,5"
const formatQty = (value, { signed = false } = {}) => {
  const { negative, intPart, decPart } = splitDecimal(value);
  const dec = (decPart + '00').slice(0, 2).replace(/0+$/, '');
  const body = `${groupThousands(intPart)}${dec ? `,${dec}` : ''}`;
  const isZero = /^0$/.test(intPart) && !dec;
  if (negative && !isZero) return `-${body}`;
  if (signed && !isZero) return `+${body}`;
  return body;
};

// "2026-09-15" -> "15/09/2026"
const formatDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '-';
};

// "2026-09-15T10:30:00" -> "15/09/2026 10:30"
const formatDateTime = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(value || ''));
  return match ? `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}` : '-';
};

module.exports = { formatMoney, formatQty, formatDate, formatDateTime };
