export const STATUS_LABELS = {
  pendiente: 'PENDIENTE',
  en_diseno: 'EN DISEÑO',
  en_produccion: 'EN PRODUCCIÓN',
  completado: 'COMPLETADO',
  entregado: 'ENTREGADO',
  cancelado: 'CANCELADO'
};

export const STATUS_FLOW = ['pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado'];

export const NEXT_STATUS = {
  pendiente: 'en_diseno',
  en_diseno: 'en_produccion',
  en_produccion: 'completado',
  completado: 'entregado'
};

// Entregado y cancelado son terminales: no admiten retroceso
export const PREVIOUS_STATUS = {
  en_diseno: 'pendiente',
  en_produccion: 'en_diseno',
  completado: 'en_produccion'
};

export const STATUS_COLORS = {
  pendiente: '#fbbf24',
  en_diseno: '#c084fc',
  en_produccion: '#60a5fa',
  completado: '#34d399',
  entregado: '#cbd5e1',
  cancelado: '#f87171'
};

export const statusLabel = (status) => STATUS_LABELS[status] || String(status).toUpperCase();
