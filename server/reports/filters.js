// Normalización y validación de filtros de informes. Todo valor llega como texto de la query string.
// Las listas cerradas evitan SQL construido con identificadores arbitrarios del cliente.

class FilterError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
    this.status = 400;
    this.code = 'INVALID_FILTER';
  }
}

const PAGE_SIZE = 10;
const ORDER_STATUSES = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado', 'cancelado'];

const single = (query, key) => {
  const value = query[key];
  if (Array.isArray(value)) throw new FilterError(key, `El filtro "${key}" se indicó más de una vez.`);
  if (value !== undefined && typeof value !== 'string') throw new FilterError(key, `El filtro "${key}" no es válido.`);
  return value === undefined ? undefined : value.trim();
};

const isRealDate = (text) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  if (y < 1900 || y > 2999) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

// Período obligatorio e inclusivo
const parsePeriod = (query) => {
  const from = single(query, 'from');
  const to = single(query, 'to');
  if (!from) throw new FilterError('from', 'La fecha Desde es obligatoria.');
  if (!to) throw new FilterError('to', 'La fecha Hasta es obligatoria.');
  if (!isRealDate(from)) throw new FilterError('from', 'La fecha Desde no es una fecha válida (AAAA-MM-DD).');
  if (!isRealDate(to)) throw new FilterError('to', 'La fecha Hasta no es una fecha válida (AAAA-MM-DD).');
  if (from > to) throw new FilterError('from', 'La fecha Desde no puede ser posterior a la fecha Hasta.');
  return { from, to };
};

const parseEnum = (query, key, allowed, fallback) => {
  const value = single(query, key);
  if (value === undefined || value === '') return fallback;
  if (!allowed.includes(value)) throw new FilterError(key, `El valor "${value}" no es válido para "${key}".`);
  return value;
};

// 'all' o un identificador entero positivo; extra admite valores especiales (ej. 'none')
const parseIdFilter = (query, key, { extra = [] } = {}) => {
  const value = single(query, key);
  if (value === undefined || value === '' || value === 'all') return 'all';
  if (extra.includes(value)) return value;
  if (!/^\d{1,9}$/.test(value) || Number(value) === 0) {
    throw new FilterError(key, `El identificador de "${key}" no es válido.`);
  }
  return Number(value);
};

const parseText = (query, key, max = 100) => {
  const value = single(query, key) || '';
  if (value.length > max) throw new FilterError(key, `El texto de "${key}" no puede superar ${max} caracteres.`);
  return value;
};

const parsePage = (query) => {
  const value = single(query, 'page');
  if (value === undefined || value === '') return 1;
  if (!/^\d{1,6}$/.test(value) || Number(value) < 1) throw new FilterError('page', 'El número de página no es válido.');
  return Number(value);
};

// Escapa comodines de LIKE para buscar el texto literal
const likePattern = (text) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

module.exports = {
  FilterError, PAGE_SIZE, ORDER_STATUSES, parsePeriod, parseEnum, parseIdFilter, parseText, parsePage, likePattern, isRealDate
};
