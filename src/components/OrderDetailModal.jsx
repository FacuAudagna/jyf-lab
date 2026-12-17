import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { X, FileText, AlertTriangle, Layers } from 'lucide-react';
import AlertMessage from './AlertMessage';
import StatusBadge from './StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatMoney, formatQty, formatDate, formatDateTime } from '../utils/format';
import { STATUS_COLORS, statusLabel } from '../utils/orderStatus';
import { STOCK_EVENT_LABELS } from '../utils/stockLabels';
import '../pages/Pedidos.css';

const PRODUCTION_STATUSES = ['en_produccion', 'completado', 'entregado'];

// Ficha técnica de solo lectura de una orden (HU21), reutilizada por Pedidos, Clientes e Informes.
const OrderDetailModal = ({ orderId, onClose, onLoadError, onRegisterSupplies }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [detailOrder, setDetailOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  // El aviso de error puede cambiar de identidad en cada render del padre: no debe repetir la consulta
  const onLoadErrorRef = useRef(onLoadError);
  useEffect(() => {
    onLoadErrorRef.current = onLoadError;
  });

  useEffect(() => {
    let active = true;
    axios.get(`/api/orders/${orderId}`)
      .then((res) => { if (active) setDetailOrder(res.data); })
      .catch((err) => {
        if (!active) return;
        const message = err.response?.data?.error || 'Error al consultar la ficha técnica.';
        if (onLoadErrorRef.current) onLoadErrorRef.current(message);
        else setError(message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderId]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setError('');
    try {
      const res = await axios.get(`/api/orders/${detailOrder.id_order}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `comprobante-${detailOrder.order_number}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error al descargar PDF:', err);
      setError('No se pudo generar el comprobante en PDF. Intentá nuevamente.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const items = detailOrder?.items || [];
  const isActive = detailOrder && PRODUCTION_STATUSES.includes(detailOrder.status);
  const hasStockInfo = items.some(it => Number(it.backed_qty) > 0 || Number(it.pending_qty) > 0 || Number(it.conserved_qty) > 0);
  const blockers = detailOrder?.delivery_blockers || [];

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '780px' }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Ficha Técnica: {detailOrder ? detailOrder.order_number : 'Cargando...'}</h3>
            {detailOrder && <div style={{ marginTop: '4px' }}><StatusBadge status={detailOrder.status} /></div>}
          </div>
          <button type="button" onClick={onClose} className="close-btn" title="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <AlertMessage type="error">{error}</AlertMessage>
          {loading || !detailOrder ? (
            !error && <p style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>Cargando ficha técnica...</p>
          ) : (
            <>
              <div className="detail-card">
                <div className="detail-grid">
                  <div>
                    <div className="detail-label">Cliente:</div>
                    <div className="detail-value">
                      {`${detailOrder.customer_name || ''} ${detailOrder.customer_last_name || ''}`.trim() || 'Cliente no registrado'}
                    </div>
                  </div>
                  <div>
                    <div className="detail-label">Fecha Emisión:</div>
                    <div className="detail-value">{formatDateTime(detailOrder.creation_date)}</div>
                  </div>
                  <div>
                    <div className="detail-label">Teléfono:</div>
                    <div className="detail-value">{detailOrder.customer_phone || 'No registrado'}</div>
                  </div>
                  <div>
                    <div className="detail-label">Fecha Entrega Estimada:</div>
                    <div className="detail-value" style={{ color: '#c4b5fd', fontWeight: 600 }}>{formatDate(detailOrder.delivery_date)}</div>
                  </div>
                  <div>
                    <div className="detail-label">Email:</div>
                    <div className="detail-value">{detailOrder.customer_email || 'No registrado'}</div>
                  </div>
                  <div>
                    <div className="detail-label">Registrado por:</div>
                    <div className="detail-value">{detailOrder.creator_username || 'Sistema'}</div>
                  </div>
                </div>

                {detailOrder.observaciones && (
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                    <div className="detail-label">Observaciones:</div>
                    <div className="detail-value" style={{ fontSize: '13px', color: '#cbd5e1' }}>{detailOrder.observaciones}</div>
                  </div>
                )}

                {detailOrder.status === 'cancelado' && (
                  <AlertMessage type="error">
                    <strong>Motivo de cancelación:</strong> {detailOrder.cancellation_reason || 'Sin motivo informado.'}
                  </AlertMessage>
                )}
              </div>

              {detailOrder.stock_review_required && (
                <AlertMessage type="warning">
                  <strong>Conciliación de inventario pendiente.</strong> {detailOrder.stock_review_note || 'Datos anteriores a la corrección de stock.'}{' '}
                  La orden no puede entregarse ni salir de producción hasta que un administrador la concilie.
                </AlertMessage>
              )}
              {blockers.length > 0 && !detailOrder.stock_review_required && detailOrder.status === 'completado' && (
                <AlertMessage type="warning">
                  <strong>Entrega bloqueada:</strong> {blockers.map(b => b.message).join(' ')}{' '}
                  Se regulariza con una carga real o un conteo de unidades libres en Productos.
                </AlertMessage>
              )}

              <div>
                <div className="section-title">Desglose de Productos Solicitados:</div>
                <div className="mini-table-wrap">
                  <table className="mini-table" style={{ minWidth: '600px' }}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>PRODUCTO</th>
                        <th className="col-right">CANTIDAD</th>
                        <th>UNIDAD</th>
                        <th className="col-right">PRECIO UNIT. HISTÓRICO</th>
                        <th className="col-right">SUBTOTAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, idx) => (
                        <tr key={it.id_order_product}>
                          <td>{idx + 1}</td>
                          <td className="cell-title">{it.product_name}</td>
                          <td className="col-right">{formatQty(it.quantity)}</td>
                          <td>{it.unit_of_measurement}</td>
                          <td className="col-right">{formatMoney(it.unit_price_applied)}</td>
                          <td className="col-right" style={{ fontWeight: 600, color: '#a5b4fc' }}>{formatMoney(it.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="total-box">
                <span className="total-box-label">Total Presupuestado:</span>
                <div className="total-box-value">{formatMoney(detailOrder.total_budgeted)}</div>
              </div>

              {(hasStockInfo || isActive) && (
                <div>
                  <div className="section-title">Situación de Inventario de la Orden:</div>
                  <div className="mini-table-wrap">
                    <table className="mini-table" style={{ minWidth: '560px' }}>
                      <thead>
                        <tr>
                          <th>PRODUCTO</th>
                          <th className="col-right">RESPALDADAS</th>
                          <th className="col-right">FALTANTE</th>
                          <th className="col-right">CONSERVADAS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it) => (
                          <tr key={it.id_order_product}>
                            <td className="cell-title">{it.product_name}</td>
                            <td className="col-right">{formatQty(it.backed_qty)} {it.unit_of_measurement}</td>
                            <td className="col-right" style={{ color: Number(it.pending_qty) > 0 ? '#f87171' : undefined, fontWeight: Number(it.pending_qty) > 0 ? 700 : undefined }}>
                              {Number(it.pending_qty) > 0 && <AlertTriangle size={12} style={{ marginRight: 4 }} />}
                              {formatQty(it.pending_qty)} {it.unit_of_measurement}
                            </td>
                            <td className="col-right">{formatQty(it.conserved_qty)} {it.unit_of_measurement}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="form-hint">
                    Respaldadas: unidades afectadas a la orden. Faltante: comprometido sin cobertura (bloquea la entrega).
                    Conservadas: trabajo útil guardado para retomar esta orden, fuera del stock general.
                  </p>
                </div>
              )}

              {detailOrder.supplies_consumed?.length > 0 && (
                <div>
                  <div className="section-title">Insumos Utilizados (Registro Interno):</div>
                  <div className="mini-table-wrap">
                    <table className="mini-table" style={{ minWidth: isAdmin ? '640px' : '500px' }}>
                      <thead>
                        <tr>
                          <th>INSUMO</th>
                          <th className="col-right">CANTIDAD</th>
                          {isAdmin && <th className="col-right">COSTO UNIT. HIST.</th>}
                          {isAdmin && <th className="col-right">SUBTOTAL</th>}
                          <th>REGISTRO</th>
                          <th>NOTA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailOrder.supplies_consumed.map((sc) => (
                          <tr key={sc.id_order_supply}>
                            <td className="cell-title">
                              {sc.supply_name}
                              {sc.supply_is_active === false && (
                                <span className="stock-tag stock-tag-review" style={{ marginLeft: '6px' }}>Inactivo</span>
                              )}
                            </td>
                            <td className="col-right" style={{ whiteSpace: 'nowrap' }}>{formatQty(sc.quantity)} {sc.unit_of_measurement}</td>
                            {isAdmin && <td className="col-right" style={{ whiteSpace: 'nowrap' }}>{sc.unit_cost_applied !== undefined ? formatMoney(sc.unit_cost_applied) : '—'}</td>}
                            {isAdmin && (
                              <td className="col-right" style={{ fontWeight: 600, color: '#a5b4fc', whiteSpace: 'nowrap' }}>
                                {sc.subtotal !== undefined ? formatMoney(sc.subtotal) : '—'}
                              </td>
                            )}
                            <td style={{ fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                              {formatDateTime(sc.created_at)}
                              {sc.author_name && <div>{sc.author_name}</div>}
                            </td>
                            <td style={{ fontSize: '12px', color: '#cbd5e1' }}>{sc.notes || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {isAdmin && detailOrder.supplies_cost_total !== undefined && (
                    <div className="total-box" style={{ marginTop: '10px' }}>
                      <span className="total-box-label">Costo Total de Insumos (Interno):</span>
                      <div className="total-box-value">{formatMoney(detailOrder.supplies_cost_total)}</div>
                    </div>
                  )}
                  <p className="form-hint">
                    Consumo interno de fabricación. Los materiales y costos internos no figuran en el comprobante PDF del cliente.
                  </p>
                </div>
              )}

              <div>
                <div className="section-title">Trazabilidad y Línea de Tiempo de Taller:</div>
                <div className="history-list">
                  {detailOrder.history?.length > 0 ? (
                    detailOrder.history.map((hItem) => (
                      <div key={hItem.id_history} className="history-row">
                        <div className="history-status" style={{ color: STATUS_COLORS[hItem.new_status] || '#c084fc' }}>
                          {statusLabel(hItem.new_status)}
                        </div>
                        <div className="history-notes">{hItem.notes}</div>
                        <div className="history-meta">
                          {formatDateTime(hItem.created_at)}
                          {hItem.author_name && <div>{hItem.author_name}</div>}
                        </div>
                      </div>
                    ))
                  ) : (
                    <span style={{ fontSize: '13px', color: '#64748b' }}>Sin eventos adicionales registrados.</span>
                  )}
                </div>
              </div>

              {detailOrder.stock_events?.length > 0 && (
                <div>
                  <div className="section-title">Tratamientos de Inventario:</div>
                  <div className="history-list">
                    {detailOrder.stock_events.map((ev) => (
                      <div key={ev.id_event} className="history-row">
                        <div className="history-status" style={{ color: '#a5b4fc' }}>{STOCK_EVENT_LABELS[ev.event_type] || ev.event_type}</div>
                        <div className="history-notes">
                          {ev.product_name && <strong>{formatQty(ev.quantity)} {ev.unit_of_measurement} de {ev.product_name}. </strong>}
                          {ev.notes}
                        </div>
                        <div className="history-meta">
                          {formatDateTime(ev.created_at)}
                          <div>{ev.author_name || 'Sistema'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer modal-footer-split">
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="btn-primary"
              disabled={downloadingPdf || !detailOrder}
              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
            >
              <FileText size={16} />
              {downloadingPdf ? 'Generando PDF...' : 'Descargar Comprobante PDF'}
            </button>
            {isAdmin && onRegisterSupplies && detailOrder?.status === 'en_produccion' && (
              <button
                type="button"
                onClick={() => onRegisterSupplies(detailOrder)}
                className="btn-secondary"
              >
                <Layers size={16} /> Registrar consumo de insumos
              </button>
            )}
          </div>
          <button type="button" onClick={onClose} className="btn-secondary">Cerrar Vista</button>
        </div>
      </div>
    </div>
  );
};

export default OrderDetailModal;
