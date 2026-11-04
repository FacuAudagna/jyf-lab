export const pad = (n) => String(n).padStart(2, '0');

export const formatMoney = (value) =>
  `$ ${Number(value || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatQty = (value) =>
  Number(value || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });

export const formatDate = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export const formatTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())} hs`;

export const formatDateTime = (value) => {
  if (!value) return '-';
  return `${formatDate(value)} ${formatTime(new Date(value))}`;
};

export const formatStepDate = (value) => {
  const d = new Date(value);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${formatTime(d)}`;
};

// YYYY-MM-DD en hora local, para inputs type="date"
export const toInputDate = (value) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Días entre hoy y la fecha indicada (negativo si ya pasó)
export const daysFromToday = (value) => {
  const target = new Date(value);
  const today = new Date();
  const a = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const b = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((a - b) / 86400000);
};
