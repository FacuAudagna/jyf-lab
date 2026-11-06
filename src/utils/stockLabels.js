// Nombres de negocio de los movimientos de saldo y de los tratamientos de inventario por orden

export const MOVEMENT_LABELS = {
  alta: { text: 'Stock inicial', className: 'pill-info' },
  carga: { text: 'Carga', className: 'pill-active' },
  ajuste: { text: 'Ajuste por conteo', className: 'pill-warning' },
  consumo: { text: 'Afectación a pedido', className: 'pill-danger' },
  reintegro: { text: 'Reintegro real', className: 'pill-admin' },
  liberacion: { text: 'Liberación de compromiso', className: 'pill-info' },
  cobertura: { text: 'Cobertura de faltante', className: 'pill-active' }
};

export const MOVEMENT_HINTS = {
  consumo: 'Descuento del saldo al entrar en producción (incluye la parte sin cobertura).',
  reintegro: 'Unidades físicas reutilizables devueltas al stock general.',
  liberacion: 'Cierre de un faltante sin cobertura: no son unidades físicas devueltas.',
  cobertura: 'Unidades libres asignadas a un faltante de pedido, sin cambio del saldo.',
  ajuste: 'Conteo de unidades libres; puede ser de variación cero.'
};

export const movementLabel = (type) => MOVEMENT_LABELS[type] || { text: type, className: 'pill-inactive' };

export const STOCK_EVENT_LABELS = {
  afectacion: 'Afectación de unidades libres',
  reutilizacion: 'Reutilización de conservadas',
  faltante: 'Faltante registrado',
  cobertura: 'Cobertura de faltante',
  devolucion: 'Devuelta al stock general',
  conservacion: 'Conservada para la orden',
  descarte: 'No utilizable',
  liberacion: 'Faltante liberado',
  conciliacion: 'Conciliación',
  revision: 'Revisión requerida',
  devolucion_declarada: 'Devolución declarada (bajo control del taller)'
};

// Identificador para que un reintento o doble clic no aplique dos veces la misma operación
export const newRequestId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
};

// Valida un número de hasta dos decimales escrito por el usuario. Devuelve centésimos o null.
export const parseQtyField = (value) => {
  const text = String(value ?? '').trim().replace(',', '.');
  if (text === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return NaN;
  const [i, d = ''] = text.split('.');
  return parseInt(i, 10) * 100 + parseInt((d + '00').slice(0, 2), 10);
};

export const toCents = (value) => Math.round(Number(value || 0) * 100);
