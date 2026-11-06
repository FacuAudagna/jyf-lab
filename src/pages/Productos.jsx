import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Search, Plus, Pencil, Package, AlertTriangle, CheckCircle2, X, History, Ban, RotateCcw, Save } from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import usePagination from '../hooks/usePagination';
import useFlash from '../hooks/useFlash';
import { useAuth } from '../context/AuthContext';
import { formatMoney, formatQty, formatDateTime } from '../utils/format';
import { movementLabel, MOVEMENT_HINTS, newRequestId } from '../utils/stockLabels';

const PAGE_SIZE = 10;
// Por debajo de este largo el motivo del ajuste se advierte como insuficiente (no se bloquea)
const RECOMMENDED_REASON_LENGTH = 10;

const EMPTY_FORM = {
  id_product: '',
  name: '',
  unit_of_measurement: 'unid.',
  price: '',
  current_stock: '0',
  minimum_stock: '2',
  description: ''
};

const StockBadge = ({ product }) => {
  const stock = parseFloat(product.current_stock);
  const min = parseFloat(product.minimum_stock);
  const unit = product.unit_of_measurement || 'unid.';
  if (stock < 0) {
    return <span className="badge-stock-danger"><AlertTriangle size={14} /> {formatQty(stock)} {unit} (Faltante)</span>;
  }
  if (stock === 0) {
    return <span className="badge-stock-danger"><AlertTriangle size={14} /> Agotado (0 {unit})</span>;
  }
  if (stock <= min) {
    return <span className="badge-stock-warning"><AlertTriangle size={14} /> {formatQty(stock)} {unit} (Bajo)</span>;
  }
  return <span className="badge-stock-ok"><CheckCircle2 size={14} /> {formatQty(stock)} {unit}</span>;
};

// Unidades comprometidas en pedidos que explican el saldo neto
const AllocationNote = ({ product }) => {
  const pending = parseFloat(product.pending_total || 0);
  const backed = parseFloat(product.backed_total || 0);
  const conserved = parseFloat(product.conserved_total || 0);
  if (!pending && !backed && !conserved) return null;
  const unit = product.unit_of_measurement || 'unid.';
  return (
    <div className="cell-subtitle allocation-note">
      {pending > 0 && <div style={{ color: '#fca5a5' }}>Faltante de pedidos: {formatQty(pending)} {unit}</div>}
      {backed > 0 && <div>Afectadas a pedidos: {formatQty(backed)} {unit}</div>}
      {conserved > 0 && <div>Conservadas para pedidos: {formatQty(conserved)} {unit}</div>}
    </div>
  );
};

const Productos = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterActive, setFilterActive] = useState('true');
  const { flash, showFlash, clearFlash } = useFlash();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  // Carga / ajuste de stock
  const [stockProduct, setStockProduct] = useState(null);
  const [stockMode, setStockMode] = useState('carga');
  const [stockValue, setStockValue] = useState('');
  const [stockReason, setStockReason] = useState('');
  const [stockError, setStockError] = useState('');
  const [stockSubmitting, setStockSubmitting] = useState(false);
  // Una clave por ingreso lógico: un reintento tras perder la respuesta no duplica la carga
  const [stockRequestId, setStockRequestId] = useState('');

  // Alta / edición
  const [showFormModal, setShowFormModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Historial de movimientos
  const [historyProduct, setHistoryProduct] = useState(null);
  const [movements, setMovements] = useState([]);
  const [loadingMovements, setLoadingMovements] = useState(false);

  // Baja / reactivación
  const [statusTarget, setStatusTarget] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);

  const { pageItems, paginationProps } = usePagination(products, PAGE_SIZE);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/products', {
        params: { search: searchTerm, is_active: filterActive }
      });
      setProducts(res.data);
    } catch (err) {
      console.error(err);
      showFlash('error', 'Error al consultar productos.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, filterActive, showFlash]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const openStockModal = (product) => {
    setStockProduct(product);
    setStockMode('carga');
    setStockValue('');
    setStockReason('');
    setStockError('');
    setStockRequestId(newRequestId());
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    const value = parseFloat(stockValue);
    if (stockMode === 'carga' && (isNaN(value) || value <= 0)) {
      setStockError('Ingresá una cantidad a cargar mayor a cero.');
      return;
    }
    if (stockMode === 'ajuste') {
      if (isNaN(value) || value < 0) {
        setStockError('Ingresá las unidades libres contadas (cero o más).');
        return;
      }
    }

    setStockSubmitting(true);
    setStockError('');
    try {
      const payload = stockMode === 'carga'
        ? { add_quantity: value, reason: stockReason, request_id: stockRequestId }
        : { counted_free: value, reason: stockReason, request_id: stockRequestId };
      const res = await axios.patch(`/api/products/${stockProduct.id_product}/stock`, payload);
      showFlash('success', res.data.message);
      setStockProduct(null);
      fetchProducts();
    } catch (err) {
      // Si cambió el contenido tras un intento con esta clave, el siguiente envío es una operación nueva
      if (err.response?.data?.code === 'REQUEST_ID_CONFLICT') setStockRequestId(newRequestId());
      setStockError(err.response?.data?.error || 'Error al actualizar el stock.');
    } finally {
      setStockSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setIsEditing(false);
    setFormData(EMPTY_FORM);
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (p) => {
    setIsEditing(true);
    setFormData({
      id_product: p.id_product,
      name: p.name,
      unit_of_measurement: p.unit_of_measurement || 'unid.',
      price: p.price,
      current_stock: p.current_stock,
      minimum_stock: p.minimum_stock,
      description: p.description || ''
    });
    setFormError('');
    setShowFormModal(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError('El nombre del producto es obligatorio.');
      return;
    }
    if (!formData.price || parseFloat(formData.price) <= 0) {
      setFormError('El precio debe ser un número mayor a cero.');
      return;
    }
    if (parseFloat(formData.minimum_stock) < 0 || (!isEditing && parseFloat(formData.current_stock) < 0)) {
      setFormError('Las cantidades de stock no pueden ser negativas.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');
    try {
      const res = isEditing
        ? await axios.put(`/api/products/${formData.id_product}`, formData)
        : await axios.post('/api/products', formData);
      showFlash('success', res.data.message);
      setShowFormModal(false);
      fetchProducts();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Error al guardar el producto.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const openHistory = async (product) => {
    setHistoryProduct(product);
    setMovements([]);
    setLoadingMovements(true);
    try {
      const res = await axios.get(`/api/products/${product.id_product}/movements`);
      setMovements(res.data);
    } catch (err) {
      console.error(err);
      setHistoryProduct(null);
      showFlash('error', err.response?.data?.error || 'Error al consultar el historial de stock.');
    } finally {
      setLoadingMovements(false);
    }
  };

  const handleConfirmStatus = async () => {
    const product = statusTarget;
    setChangingStatus(true);
    try {
      const res = await axios.patch(`/api/products/${product.id_product}/status`, { is_active: !product.is_active });
      showFlash('success', res.data.message);
      fetchProducts();
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'Error al cambiar el estado del producto.');
    } finally {
      setChangingStatus(false);
      setStatusTarget(null);
    }
  };

  const updateField = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });
  const reasonShort = stockReason.trim().length < RECOMMENDED_REASON_LENGTH;
  // Conteo: saldo neto objetivo = libres contadas - faltantes pendientes (F - P)
  const pendingOfProduct = stockProduct ? parseFloat(stockProduct.pending_total || 0) : 0;
  const balanceOfProduct = stockProduct ? parseFloat(stockProduct.current_stock) : 0;
  const expectedFree = Math.max(balanceOfProduct + pendingOfProduct, 0);
  const typedValue = parseFloat(stockValue);
  const countMatches = stockProduct && stockMode === 'ajuste' && stockValue !== ''
    && Math.round(typedValue * 100) === Math.round(expectedFree * 100);
  let stockPreview = '';
  if (stockProduct && stockValue !== '' && !isNaN(typedValue) && typedValue >= 0) {
    const unit = stockProduct.unit_of_measurement;
    if (stockMode === 'carga' && typedValue > 0) {
      const covers = Math.min(typedValue, pendingOfProduct);
      stockPreview = `Saldo neto resultante: ${formatQty(balanceOfProduct + typedValue)} ${unit}.`
        + (covers > 0 ? ` Respalda ${formatQty(covers)} ${unit} de faltantes de pedidos.` : '');
    } else if (stockMode === 'ajuste') {
      const covers = Math.min(typedValue, pendingOfProduct);
      stockPreview = `Saldo neto resultante: ${formatQty(typedValue - pendingOfProduct)} ${unit}`
        + (pendingOfProduct > 0 ? ` (${formatQty(typedValue)} libres − ${formatQty(pendingOfProduct)} comprometidas sin cobertura).` : '.')
        + (covers > 0 ? ` Respalda ${formatQty(covers)} ${unit} de faltantes.` : '');
    }
  }

  return (
    <Layout title="Catálogo de Productos" subtitle="Productos terminados: precios de venta y existencias en taller">
      <div className="page-stack">
        {flash && <AlertMessage type={flash.type} onClose={clearFlash}>{flash.text}</AlertMessage>}

        {!isAdmin && (
          <AlertMessage type="info">
            Los precios y el stock solo los modifica un administrador. Podés consultar el historial de movimientos de cada producto.
          </AlertMessage>
        )}

        <div className="page-toolbar">
          <div className="toolbar-group">
            <div className="search-box">
              <Search size={18} color="#94a3b8" />
              <input
                type="text"
                placeholder="Buscar producto por nombre o descripción..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="filter-input-wrap">
              <label htmlFor="products-status">Estado:</label>
              <select id="products-status" value={filterActive} onChange={(e) => setFilterActive(e.target.value)}>
                <option value="true">Solo Activos</option>
                <option value="false">Solo Inactivos</option>
                <option value="all">Todos</option>
              </select>
            </div>
          </div>

          {isAdmin && (
            <button onClick={openCreateModal} className="btn-primary">
              <Plus size={18} /> Nuevo Producto
            </button>
          )}
        </div>

        <div className="table-card">
          <table className="custom-table table-stack">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Unidad</th>
                <th className="col-right">Precio Unit. Venta</th>
                <th>Saldo Neto</th>
                <th>Stock Mínimo</th>
                <th>Estado</th>
                <th className="col-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="table-empty">Cargando catálogo de productos...</td></tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-empty">
                    <div className="table-empty-content">
                      <Package size={32} color="#64748b" />
                      <span>No se encontraron productos en el catálogo.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                pageItems.map((p) => (
                  <tr key={p.id_product}>
                    <td className="col-main">
                      <div className="cell-title">{p.name}</div>
                      {p.description && <div className="cell-subtitle">{p.description}</div>}
                    </td>
                    <td data-label="Unidad">{p.unit_of_measurement || 'unid.'}</td>
                    <td data-label="Precio Unit. Venta" className="col-right nowrap cell-title">{formatMoney(p.price)}</td>
                    <td data-label="Saldo Neto">
                      <StockBadge product={p} />
                      <AllocationNote product={p} />
                    </td>
                    <td data-label="Stock Mínimo" className="nowrap">{formatQty(p.minimum_stock)} {p.unit_of_measurement}</td>
                    <td data-label="Estado">
                      <span className={`pill ${p.is_active ? 'pill-active' : 'pill-inactive'}`}>
                        {p.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="col-right">
                      <div className="row-actions">
                        <button onClick={() => openHistory(p)} className="btn-action-icon btn-action-view" title="Historial de stock">
                          <History size={16} />
                        </button>
                        {isAdmin && p.is_active && (
                          <>
                            <button onClick={() => openStockModal(p)} className="btn-action-icon btn-action-stock" title="Cargar o ajustar stock">
                              <Package size={15} />
                            </button>
                            <button onClick={() => openEditModal(p)} className="btn-action-icon btn-action-edit" title="Editar datos">
                              <Pencil size={15} />
                            </button>
                          </>
                        )}
                        {isAdmin && (
                          p.is_active ? (
                            <button onClick={() => setStatusTarget(p)} className="btn-action-icon btn-action-cancel" title="Desactivar">
                              <Ban size={15} />
                            </button>
                          ) : (
                            <button onClick={() => setStatusTarget(p)} className="btn-action-icon btn-action-activate" title="Reactivar">
                              <RotateCcw size={15} />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {!loading && <Pagination {...paginationProps} itemLabel="productos" />}
        </div>

        {/* Carga de mercadería o ajuste por conteo físico */}
        {stockProduct && (
          <div className="modal-overlay">
            <div className="modal-content modal-sm">
              <div className="modal-header">
                <h3 className="modal-title">Stock: {stockProduct.name}</h3>
                <button onClick={() => setStockProduct(null)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleStockSubmit} noValidate>
                <div className="modal-body">
                  <AlertMessage type="error">{stockError}</AlertMessage>
                  <p>
                    Saldo disponible neto: <strong>{formatQty(stockProduct.current_stock)} {stockProduct.unit_of_measurement}</strong>
                  </p>
                  {pendingOfProduct > 0 && (
                    <AlertMessage type="info">
                      Hay {formatQty(pendingOfProduct)} {stockProduct.unit_of_measurement} comprometidas en pedidos sin cobertura (faltantes).
                      Las unidades que ingreses las respaldarán primero, por antigüedad del pedido, sin volver a descontarlas.
                    </AlertMessage>
                  )}

                  <div className="segmented">
                    <label className={`segmented-option ${stockMode === 'carga' ? 'segmented-option-active' : ''}`}>
                      <input type="radio" name="stock-mode" checked={stockMode === 'carga'} onChange={() => { setStockMode('carga'); setStockValue(''); }} />
                      Cargar mercadería
                    </label>
                    <label className={`segmented-option ${stockMode === 'ajuste' ? 'segmented-option-active' : ''}`}>
                      <input type="radio" name="stock-mode" checked={stockMode === 'ajuste'} onChange={() => { setStockMode('ajuste'); setStockValue(''); }} />
                      Conteo de unidades libres
                    </label>
                  </div>

                  <div className="form-group">
                    <label>
                      {stockMode === 'carga'
                        ? `Cantidad ingresada (${stockProduct.unit_of_measurement}) *`
                        : `Unidades libres contadas (${stockProduct.unit_of_measurement}) *`}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={stockMode === 'carga' ? '0.01' : '0'}
                      className="form-control"
                      placeholder={stockMode === 'carga' ? 'Ej: 5' : ''}
                      value={stockValue}
                      onChange={(e) => setStockValue(e.target.value)}
                      autoFocus
                    />
                    {stockMode === 'ajuste' && (
                      <span className="form-hint">
                        Contá solo las unidades libres de este producto. No incluyas las ya afectadas a pedidos en producción
                        ni las conservadas para retomar un pedido. Esperadas según el sistema: {formatQty(expectedFree)} {stockProduct.unit_of_measurement}.
                      </span>
                    )}
                    {stockPreview && (
                      <span className="form-hint" style={{ color: '#c4b5fd' }}>{stockPreview}</span>
                    )}
                    {countMatches && (
                      <span className="form-hint" style={{ color: '#fbbf24' }}>
                        El conteo coincide con lo esperado. Se registrará como conteo verificado sin diferencias.
                      </span>
                    )}
                  </div>

                  <div className="form-group">
                    <label>{stockMode === 'carga' ? 'Referencia del ingreso (recomendada)' : 'Motivo del ajuste (recomendado)'}</label>
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder={stockMode === 'carga'
                        ? 'Ej: Remito 0001-00004521 de Distribuidora Gráfica'
                        : 'Ej: Conteo de fin de mes: 2 unidades dañadas por humedad'}
                      value={stockReason}
                      onChange={(e) => setStockReason(e.target.value)}
                    />
                    {stockMode === 'ajuste' && reasonShort && !countMatches ? (
                      <span className="form-hint" style={{ color: '#fbbf24' }}>
                        {stockReason.trim().length === 0 ? 'No indicaste un motivo.' : 'El motivo es muy corto.'} Podés confirmar igual; quedará registrado así en el historial de stock.
                      </span>
                    ) : (
                      <span className="form-hint">Queda registrado en el historial de stock junto con tu usuario.</span>
                    )}
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" onClick={() => setStockProduct(null)} className="btn-secondary">Cancelar</button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={stockSubmitting}
                  >
                    {stockSubmitting ? 'Guardando...' : (stockMode === 'carga' ? 'Confirmar Carga' : 'Confirmar Ajuste')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Alta / edición */}
        {showFormModal && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header">
                <h3 className="modal-title">{isEditing ? 'Modificar Producto' : 'Nuevo Producto'}</h3>
                <button onClick={() => setShowFormModal(false)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleFormSubmit} noValidate>
                <div className="modal-body">
                  <AlertMessage type="error">{formError}</AlertMessage>

                  <div className="form-group">
                    <label>Nombre del Producto *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ej: Banner Roll-Up 0.85x2.00m"
                      value={formData.name}
                      onChange={updateField('name')}
                      autoFocus
                    />
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label>Unidad de Medida *</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="unid. / pack / m2"
                        value={formData.unit_of_measurement}
                        onChange={updateField('unit_of_measurement')}
                      />
                    </div>
                    <div className="form-group">
                      <label>Precio de Venta ($) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="form-control"
                        placeholder="Ej: 35000"
                        value={formData.price}
                        onChange={updateField('price')}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label>{isEditing ? 'Stock Actual' : 'Stock Inicial *'}</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control"
                        value={formData.current_stock}
                        onChange={updateField('current_stock')}
                        disabled={isEditing}
                      />
                      {isEditing && <span className="form-hint">Se modifica con "Cargar o ajustar stock" para que quede registrado.</span>}
                    </div>
                    <div className="form-group">
                      <label>Stock Mínimo de Alerta *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control"
                        value={formData.minimum_stock}
                        onChange={updateField('minimum_stock')}
                      />
                    </div>
                  </div>

                  {isEditing && (
                    <span className="form-hint">
                      Un cambio de precio aplica a los pedidos nuevos; los pedidos ya registrados conservan su precio histórico.
                    </span>
                  )}

                  <div className="form-group">
                    <label>Descripción / Especificaciones Técnicas</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      placeholder="Materiales, terminación, tamaño..."
                      value={formData.description}
                      onChange={updateField('description')}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" onClick={() => setShowFormModal(false)} className="btn-secondary">Cancelar</button>
                  <button type="submit" className="btn-primary" disabled={formSubmitting}>
                    <Save size={16} /> {formSubmitting ? 'Guardando...' : (isEditing ? 'Guardar Cambios' : 'Registrar Producto')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Historial de movimientos */}
        {historyProduct && (
          <div className="modal-overlay">
            <div className="modal-content modal-lg">
              <div className="modal-header">
                <div>
                  <span className="modal-kicker">Historial de Stock</span>
                  <h3 className="modal-title">{historyProduct.name}</h3>
                </div>
                <button onClick={() => setHistoryProduct(null)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body">
                <p>
                  Saldo disponible neto: <strong>{formatQty(historyProduct.current_stock)} {historyProduct.unit_of_measurement}</strong>
                </p>
                <p className="form-hint">
                  El saldo neto descuenta los compromisos de pedidos, incluso los que todavía no tienen cobertura; no es un conteo físico.
                  «Cobertura de faltante» asigna unidades libres a un pedido sin cambiar el saldo.
                </p>
                <div className="mini-table-wrap">
                  <table className="mini-table" style={{ minWidth: '760px' }}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Tipo</th>
                        <th className="col-right">Cantidad</th>
                        <th className="col-right">Stock Result.</th>
                        <th>Detalle</th>
                        <th>Usuario</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingMovements ? (
                        <tr><td colSpan="6" className="table-empty">Cargando historial...</td></tr>
                      ) : movements.length === 0 ? (
                        <tr><td colSpan="6" className="table-empty">Todavía no hay movimientos registrados para este producto.</td></tr>
                      ) : (
                        movements.map((m) => {
                          const label = movementLabel(m.movement_type);
                          const qty = parseFloat(m.quantity);
                          const allocated = parseFloat(m.allocated_qty || 0);
                          return (
                            <tr key={m.id_movement}>
                              <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.created_at)}</td>
                              <td>
                                <span className={`pill ${label.className}`} title={MOVEMENT_HINTS[m.movement_type] || ''}>{label.text}</span>
                                {m.legacy && <div className="cell-muted" style={{ fontSize: '11px' }}>Anterior a la corrección</div>}
                              </td>
                              <td className="col-right" style={{ fontWeight: 700, color: qty >= 0 ? '#34d399' : '#f87171', whiteSpace: 'nowrap' }}>
                                {qty > 0 ? '+' : ''}{formatQty(qty)}
                                {allocated > 0 && <div className="cell-muted" style={{ fontWeight: 500, fontSize: '11px' }}>asigna {formatQty(allocated)}</div>}
                              </td>
                              <td className="col-right">{formatQty(m.new_stock)}</td>
                              <td style={{ minWidth: '240px' }}>
                                {m.order_number && <strong>{m.order_number}</strong>}
                                {m.order_number && m.reason ? ' · ' : ''}
                                {m.reason || (!m.order_number && <span className="cell-muted">Sin detalle</span>)}
                              </td>
                              <td className="nowrap">{m.author_name || 'Sistema'}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="modal-footer">
                <button onClick={() => setHistoryProduct(null)} className="btn-secondary">Cerrar</button>
              </div>
            </div>
          </div>
        )}

        {statusTarget && (
          <ConfirmModal
            title={statusTarget.is_active ? 'Desactivar producto' : 'Reactivar producto'}
            variant={statusTarget.is_active ? 'danger' : 'primary'}
            confirmLabel={statusTarget.is_active ? 'Desactivar' : 'Reactivar'}
            loading={changingStatus}
            onConfirm={handleConfirmStatus}
            onCancel={() => setStatusTarget(null)}
          >
            {statusTarget.is_active ? (
              <p>
                <strong>{statusTarget.name}</strong> dejará de ofrecerse en pedidos nuevos.
                Los pedidos que ya lo incluyen no se modifican.
              </p>
            ) : (
              <p><strong>{statusTarget.name}</strong> volverá a estar disponible para pedidos nuevos.</p>
            )}
          </ConfirmModal>
        )}
      </div>
    </Layout>
  );
};

export default Productos;
