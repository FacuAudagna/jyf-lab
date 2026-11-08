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
  // Fecha y hora en dos líneas para la línea de tiempo de estados (DD/MM/AAAA y HH:MM hs)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}\n${formatTime(d)}`;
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

// Fechas que la API de informes entrega como texto ('YYYY-MM-DD' o 'YYYY-MM-DDTHH:MM:SS'),
// ya en hora de Argentina: se formatean sin convertir zonas horarias.
export const formatIsoDate = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
};

export const formatIsoDateTime = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]} hs` : '-';
};

// Hoy y primer día del mes en el horario del taller (America/Argentina/Buenos_Aires)
export const workshopToday = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

export const workshopMonthStart = () => `${workshopToday().slice(0, 8)}01`;

// Cantidad con signo explícito: +3, -2, 0
export const formatSignedQty = (value) => {
  const n = Number(value || 0);
  return `${n > 0 ? '+' : ''}${formatQty(n)}`;
};
