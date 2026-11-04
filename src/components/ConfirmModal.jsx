import { X, AlertTriangle } from 'lucide-react';

const ConfirmModal = ({
  title,
  children,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'primary',
  loading = false,
  disabled = false,
  onConfirm,
  onCancel
}) => (
  <div className="modal-overlay" style={{ zIndex: 1200 }}>
    <div className={`modal-content modal-sm ${variant === 'danger' ? 'modal-danger' : ''}`}>
      <div className="modal-header">
        <h3 className="modal-title modal-title-icon">
          {variant === 'danger' && <AlertTriangle size={20} />}
          {title}
        </h3>
        <button type="button" onClick={onCancel} className="close-btn" title="Cerrar">
          <X size={20} />
        </button>
      </div>
      <div className="modal-body">{children}</div>
      <div className="modal-footer">
        <button type="button" onClick={onCancel} className="btn-secondary">
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={variant === 'danger' ? 'btn-primary btn-danger' : 'btn-primary'}
          disabled={loading || disabled}
        >
          {loading ? 'Procesando...' : confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export default ConfirmModal;
