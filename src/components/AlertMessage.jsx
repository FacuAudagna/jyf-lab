import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info
};

const AlertMessage = ({ type = 'error', children, onClose }) => {
  if (!children) return null;
  const Icon = ICONS[type] || Info;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} className="alert-icon" />
      <div className="alert-text">{children}</div>
      {onClose && (
        <button type="button" className="alert-close" onClick={onClose} title="Cerrar">
          <X size={16} />
        </button>
      )}
    </div>
  );
};

export default AlertMessage;
