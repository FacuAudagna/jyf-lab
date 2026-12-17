import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { X, Plus, Trash2, AlertTriangle, Layers } from 'lucide-react';
import AlertMessage from './AlertMessage';
import { formatMoney, formatQty, formatDateTime } from '../utils/format';
import { newRequestId, parseQtyField, toCents } from '../utils/stockLabels';

const MAX_QTY_CENTS = 9999999999;

const checkSupplyQty = (text) => {
  if (String(text ?? '').trim().startsWith('-')) return { error: 'La cantidad no puede ser negativa.' };
  const cents = parseQtyField(text);
  if (cents === null) return { error: 'Indicá la cantidad.' };
  if (Number.isNaN(cents)) return { error: 'Usá un número con hasta dos decimales.' };
  if (cents === 0) return { error: 'Debe ser mayor a cero.' };
  if (cents > MAX_QTY_CENTS) return { error: 'Supera el máximo admitido.' };
  return { cents };
};

const centsText = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const calcCost = (qtyCents, unitCost) => Math.round((qtyCents * Math.round(Number(unitCost || 0) * 100)) / 100) / 100;

// Modal exclusivo de administrador para registrar consumo explícito de insumos en órdenes EN PRODUCCIÓN (HU15 B1).
const OrderSuppliesModal = ({ order, onClose, onSaved }) => {
  const [detail, setDetail] = useState(null);
  const [supplies, setSupplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [requestId, setRequestId] = useState(() => newRequestId());

  // Borrador para agregar un insumo a la lista del consumo
  const [selectedSupplyId, setSelectedSupplyId] = useState('');
  const [draftQty, setDraftQty] = useState('');
  const [lines, setLines] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ordRes, supRes] = await Promise.all([
        axios.get(`/api/orders/${order.id_order}`),
        axios.get('/api/supplies', { params: { is_active: 'true' } })
      ]);
      setDetail(ordRes.data);
      setSupplies(supRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudieron cargar los insumos o la situación actual de la orden.');
    } finally {
      setLoading(false);
    }
  }, [order.id_order]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const supplyMap = new Map(supplies.map(s => [s.id_supply, s]));
  const selectedSupply = selectedSupplyId ? supplyMap.get(Number(selectedSupplyId)) || null : null;
  const draftCheck = draftQty !== '' ? checkSupplyQty(draftQty) : { error: null };

  const handleAddLine = () => {
    if (!selectedSupply) {
      setError('Seleccioná un insumo activo de la lista.');
      return;
    }
    const check = checkSupplyQty(draftQty);
    if (check.error) {
      setError(check.error);
      return;
    }
    setError('');
    setLines(prev => {
      const idx = prev.findIndex(l => l.id_supply === selectedSupply.id_supply);
      if (idx !== -1) {
        const existingCheck = checkSupplyQty(prev[idx].quantity);
        const totalCents = (existingCheck.cents || 0) + check.cents;
        return prev.map((l, i) => (i === idx ? { ...l, quantity: String(totalCents / 100) } : l));
      }
      return [...prev, { id_supply: selectedSupply.id_supply, quantity: String(check.cents / 100) }];
    });
    setSelectedSupplyId('');
    setDraftQty('');
  };

  const handleLineQtyChange = (idSupply, value) => {
    setLines(prev => prev.map(l => (l.id_supply === idSupply ? { ...l, quantity: value } : l)));
    setError('');
  };

  const handleRemoveLine = (idSupply) => {
    setLines(prev => prev.filter(l => l.id_supply !== idSupply));
    setError('');
  };

  // Evaluación en vivo de cada renglón: stock resultante, alertas críticas y costo estimado
  const evaluatedLines = lines.map((line) => {
    const supply = supplyMap.get(line.id_supply);
    const check = checkSupplyQty(line.quantity);
    const availableCents = supply ? toCents(supply.current_stock) : 0;
    const minCents = supply ? toCents(supply.minimum_stock) : 0;
    const qtyCents = check.cents || 0;
    const resultingCents = availableCents - qtyCents;
    const insufficient = !check.error && supply && qtyCents > availableCents;
    const willBeCritical = !check.error && !insufficient && supply && resultingCents <= minCents;
    const subtotal = !check.error && supply ? calcCost(qtyCents, supply.unit_cost) : 0;
    return { line, supply, check, availableCents, resultingCents, insufficient, willBeCritical, subtotal };
  });

  const hasInvalidLine = evaluatedLines.some(ev => ev.check.error || ev.insufficient || !ev.supply);
  const totalEstimatedCost = evaluatedLines.reduce((acc, ev) => acc + ev.subtotal, 0);
  const canSubmit = !loading && !saving && detail?.status === 'en_produccion' && evaluatedLines.length > 0 && !hasInvalidLine;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!detail) return;
    if (lines.length === 0) {
      setError('Agregá al menos un insumo utilizado para registrar el consumo.');
      return;
    }
    if (hasInvalidLine) {
      setError('Revisá las cantidades marcadas: verificá que sean positivas y no superen el stock disponible.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        items: evaluatedLines.map(ev => ({
          id_supply: ev.line.id_supply,
          quantity: centsText(ev.check.cents)
        })),
        notes: notes.trim(),
        expected_version: detail.row_version,
        request_id: requestId
      };
      const res = await axios.post(`/api/orders/${order.id_order}/supplies-consumption`, payload);
      window.dispatchEvent(new Event('supplies:changed'));
      onSaved(res.data);
    } catch (err) {
      const data = err.response?.data || {};
      if (data.code === 'STALE_ORDER_STATE' || data.code === 'REQUEST_ID_CONFLICT') {
        setRequestId(newRequestId());
        loadData();
      }
      setError(data.error || 'Error al registrar el consumo de insumos.');
    } finally {
      setSaving(false);
    }
  };

  const existingConsumptions = detail?.supplies_consumed || [];

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '760px' }}>
        <div className="modal-header">
          <div>
            <span className="modal-kicker">Consumo explícito de fabricación (Administrador)</span>
            <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Layers size={20} color="#c084fc" /> Insumos utilizados · {order.order_number}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="close-btn" title="Cerrar" disabled={saving}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <AlertMessage type="error">{error}</AlertMessage>

            <AlertMessage type="info">
              Registrá únicamente las materias primas consumidas al fabricar unidades propias para esta orden.
              Si el pedido se cubre con stock terminado existente, unidades conservadas o compra a terceros, no corresponde descontar insumos.
            </AlertMessage>

            {loading ? (
              <p className="form-hint" style={{ textAlign: 'center', padding: '16px' }}>Cargando insumos activos...</p>
            ) : detail && detail.status !== 'en_produccion' ? (
              <AlertMessage type="warning">
                Esta orden ya no se encuentra EN PRODUCCIÓN (estado actual: {detail.status}). Solo se pueden declarar consumos durante producción.
              </AlertMessage>
            ) : (
              <>
                {existingConsumptions.length > 0 && (
                  <div className="detail-card" style={{ padding: '12px 14px' }}>
                    <div className="section-title" style={{ marginBottom: '6px' }}>Consumos ya registrados en esta orden ({existingConsumptions.length})</div>
                    <ul className="compact-list" style={{ fontSize: '12.5px', color: '#cbd5e1', margin: 0 }}>
                      {existingConsumptions.map(c => (
                        <li key={c.id_order_supply}>
                          <strong>{formatQty(c.quantity)} {c.unit_of_measurement}</strong> de {c.supply_name}
                          {c.subtotal !== undefined && ` (${formatMoney(c.subtotal)})`}
                          {' · '}{formatDateTime(c.created_at)}
                          {c.notes ? ` — ${c.notes}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="product-picker">
                  <div className="form-row" style={{ alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ flex: 2 }}>
                      <label htmlFor="consume-supply-select">Insumo activo</label>
                      <select
                        id="consume-supply-select"
                        className="form-control"
                        value={selectedSupplyId}
                        onChange={(e) => { setSelectedSupplyId(e.target.value); setError(''); }}
                      >
                        <option value="">Seleccionar insumo...</option>
                        {supplies.map(s => (
                          <option key={s.id_supply} value={s.id_supply}>
                            {s.name} — Disp.: {formatQty(s.current_stock)} {s.unit_of_measurement} ({formatMoney(s.unit_cost)}/{s.unit_of_measurement})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group" style={{ flex: 1 }}>
                      <label htmlFor="consume-supply-qty">
                        Cantidad {selectedSupply ? `(${selectedSupply.unit_of_measurement})` : ''}
                      </label>
                      <input
                        id="consume-supply-qty"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        className={`form-control${draftCheck.error ? ' input-error' : ''}`}
                        placeholder="Ej: 4 o 2.5"
                        value={draftQty}
                        onChange={(e) => { setDraftQty(e.target.value); setError(''); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddLine(); } }}
                      />
                    </div>

                    <button type="button" onClick={handleAddLine} className="btn-secondary" style={{ height: '40px' }}>
                      <Plus size={16} /> Agregar
                    </button>
                  </div>
                  {selectedSupply && (
                    <span className="form-hint">
                      Stock actual: <strong>{formatQty(selectedSupply.current_stock)} {selectedSupply.unit_of_measurement}</strong> ·
                      Mínimo: {formatQty(selectedSupply.minimum_stock)} {selectedSupply.unit_of_measurement} ·
                      Costo unitario vigente: {formatMoney(selectedSupply.unit_cost)}
                    </span>
                  )}
                </div>

                <div>
                  <div className="section-title">Materiales a descontar en esta operación</div>
                  <div className="mini-table-wrap">
                    <table className="mini-table" style={{ minWidth: '620px' }}>
                      <thead>
                        <tr>
                          <th>INSUMO</th>
                          <th className="col-right">CANTIDAD</th>
                          <th className="col-right">STOCK RESULTANTE</th>
                          <th className="col-right">COSTO UNIT.</th>
                          <th className="col-right">SUBTOTAL</th>
                          <th style={{ textAlign: 'center' }}>QUITAR</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evaluatedLines.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="table-empty" style={{ padding: '18px' }}>
                              Seleccioná un insumo y su cantidad utilizada, luego pulsá «Agregar».
                            </td>
                          </tr>
                        ) : (
                          evaluatedLines.map(({ line, supply, check, resultingCents, insufficient, willBeCritical, subtotal }) => {
                            const unit = supply?.unit_of_measurement || 'unid.';
                            const lineErr = check.error || (insufficient ? `Supera el disponible (${formatQty(supply.current_stock)} ${unit}).` : '');
                            return (
                              <tr key={line.id_supply}>
                                <td className="cell-title">
                                  {supply?.name || `Insumo #${line.id_supply}`}
                                  {willBeCritical && (
                                    <div style={{ fontSize: '11px', color: '#fbbf24', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                      <AlertTriangle size={12} /> Quedará en stock crítico (mín. {formatQty(supply.minimum_stock)} {unit})
                                    </div>
                                  )}
                                </td>
                                <td className="col-right">
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      aria-label={`Cantidad de ${supply?.name || line.id_supply}`}
                                      className={`form-control order-line-qty${lineErr ? ' input-error' : ''}`}
                                      style={{ width: '88px' }}
                                      value={line.quantity}
                                      onChange={(e) => handleLineQtyChange(line.id_supply, e.target.value)}
                                    />
                                    <span style={{ color: '#94a3b8', fontSize: '12px' }}>{unit}</span>
                                  </div>
                                  {lineErr && <div className="field-error" style={{ textAlign: 'right' }}>{lineErr}</div>}
                                </td>
                                <td className="col-right" style={{ color: insufficient ? '#f87171' : willBeCritical ? '#fbbf24' : '#cbd5e1', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                  {check.error || !supply ? '—' : `${formatQty(resultingCents / 100)} ${unit}`}
                                </td>
                                <td className="col-right" style={{ whiteSpace: 'nowrap' }}>{supply ? formatMoney(supply.unit_cost) : '—'}</td>
                                <td className="col-right" style={{ fontWeight: 600, color: '#a5b4fc', whiteSpace: 'nowrap' }}>
                                  {lineErr ? '—' : formatMoney(subtotal)}
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveLine(line.id_supply)}
                                    className="action-btn"
                                    title="Quitar insumo"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="total-box">
                  <span className="total-box-label">Costo interno estimado (este registro):</span>
                  <div className="total-box-value">{formatMoney(totalEstimatedCost)}</div>
                </div>

                <div className="form-group">
                  <label htmlFor="consume-supply-notes">Nota de fabricación (opcional)</label>
                  <textarea
                    id="consume-supply-notes"
                    className="form-control"
                    rows="2"
                    placeholder="Ej: Impresión de 2 banners faltantes en lona frontlight..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <p className="form-hint">
                  El descuento de insumos se confirma junto con el registro y congela el costo unitario actual.
                  El costo interno solo es visible para administradores y no aparece en el comprobante PDF del cliente.
                </p>
              </>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={saving}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={!canSubmit}>
              <Layers size={16} />
              {saving ? 'Registrando...' : 'Confirmar Consumo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default OrderSuppliesModal;
