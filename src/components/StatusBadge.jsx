import { Clock, Palette, Cog, CheckCircle2, Truck, XCircle } from 'lucide-react';

const BADGES = {
  pendiente: { icon: Clock, text: 'Pendiente' },
  en_diseno: { icon: Palette, text: 'En Diseño' },
  en_produccion: { icon: Cog, text: 'En Producción' },
  completado: { icon: CheckCircle2, text: 'Completado' },
  entregado: { icon: Truck, text: 'Entregado' },
  cancelado: { icon: XCircle, text: 'Cancelado' }
};

const StatusBadge = ({ status }) => {
  const badge = BADGES[status];
  if (!badge) return <span className="order-status-badge">{status}</span>;
  const Icon = badge.icon;
  return (
    <span className={`order-status-badge status-badge-${status}`}>
      <Icon size={13} /> {badge.text}
    </span>
  );
};

export default StatusBadge;
