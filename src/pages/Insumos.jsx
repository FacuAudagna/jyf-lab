import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Search, Plus, Eye, Pencil, Ban, RotateCcw, X, AlertTriangle, CheckCircle2, Save, Layers } from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import usePagination from '../hooks/usePagination';
import useFlash from '../hooks/useFlash';
import { useAuth } from '../context/AuthContext';
import { formatMoney, formatQty, formatDateTime } from '../utils/format';

const PAGE_SIZE = 10;

const UNITS = [
  { value: 'unidades', label: 'Unidades' },
  { value: 'ml', label: 'Mililitros (ml)' },
  { value: 'mts', label: 'Metros (mts)' },
  { value: 'm2', label: 'Metros cuadrados (m²)' },
  { value: 'gramos', label: 'Gramos (g)' },
  { value: 'hojas', label: 'Hojas' }
];

const EMPTY_FORM = {
  id_supply: '',
  name: '',
  unit_of_measurement: 'unidades',
  current_stock: '0',
  minimum_stock: '0',
  unit_cost: '',
  description: '',
  provider: ''
};

const StockBadge = ({ supply }) => {
  const stock = parseFloat(supply.current_stock);
  const min = parseFloat(supply.minimum_stock);
  const unit = supply.unit_of_measurement || 'unidades';
  if (stock === 0) {
    return <span className="badge-stock-danger"><AlertTriangle size={14} /> Agotado (0 {unit})</span>;
  }
  if (stock <= min) {
    return <span className="badge-stock-warning"><AlertTriangle size={14} /> {formatQty(stock)} {unit} (Bajo)</span>;
  }
  return <span className="badge-stock-ok"><CheckCircle2 size={14} /> {formatQty(stock)} {unit}</span>;
};

const Insumos = () => {
  const [supplies, setSupplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchName, setSearchName] = useState('');
  const [filterActive, setFilterActive] = useState('true');
  const { flash, showFlash, clearFlash } = useFlash();

  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [showFormModal, setShowFormModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [detailSupply, setDetailSupply] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);

  const { pageItems, paginationProps } = usePagination(supplies, PAGE_SIZE);

  const fetchSupplies = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/supplies', {
        params: { name: searchName, is_active: filterActive }
      });
      setSupplies(response.data);
    } catch (err) {
      console.error(err);
      showFlash('error', 'Error al obtener la lista de insumos.');
    } finally {
      setLoading(false);
    }
  }, [searchName, filterActive, showFlash]);

  useEffect(() => {
    fetchSupplies();
  }, [fetchSupplies]);

  const openCreateModal = () => {
    setIsEditing(false);
    setFormData(EMPTY_FORM);
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (supply) => {
    setIsEditing(true);
    setFormData({
      id_supply: supply.id_supply,
      name: supply.name,
      unit_of_measurement: supply.unit_of_measurement || 'unidades',
      current_stock: String(supply.current_stock),
      minimum_stock: String(supply.minimum_stock),
      unit_cost: String(supply.unit_cost),
      description: supply.description || '',
      provider: supply.provider || ''
    });
    setFormError('');
    setDetailSupply(null);
    setShowFormModal(true);
  };

  const validateForm = () => {
    if (!formData.name.trim()) return 'El nombre del insumo es obligatorio.';
    if (!formData.provider.trim()) return 'El proveedor es obligatorio.';
    const current = parseFloat(formData.current_stock);
    const minimum = parseFloat(formData.minimum_stock || 0);
    const cost = parseFloat(formData.unit_cost);
    if (isNaN(current) || current < 0) return 'El stock actual debe ser un número mayor o igual a cero.';
    if (isNaN(minimum) || minimum < 0) return 'El stock mínimo debe ser un número mayor o igual a cero.';
    if (isNaN(cost) || cost <= 0) return 'El costo unitario debe ser un número mayor a cero.';
    return null;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (isEditing) {
        await axios.put(`/api/supplies/${formData.id_supply}`, formData);
        showFlash('success', `Insumo "${formData.name}" modificado correctamente.`);
      } else {
        await axios.post('/api/supplies', formData);
        showFlash('success', `Insumo "${formData.name}" registrado correctamente.`);
      }
      setShowFormModal(false);
      fetchSupplies();
      window.dispatchEvent(new Event('supplies:changed'));
    } catch (err) {
      setFormError(err.response?.data?.error || 'Error al guardar los datos del insumo.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmStatus = async () => {
    const supply = statusTarget;
    setChangingStatus(true);
    try {
      await axios.patch(`/api/supplies/${supply.id_supply}/status`, { is_active: !supply.is_active });
      showFlash('success', supply.is_active
        ? `Insumo "${supply.name}" dado de baja. Podés reactivarlo desde el filtro "Solo Inactivos".`
        : `Insumo "${supply.name}" reactivado.`);
      setStatusTarget(null);
      fetchSupplies();
      window.dispatchEvent(new Event('supplies:changed'));
    } catch (err) {
      setStatusTarget(null);
      showFlash('error', err.response?.data?.error || 'Error al cambiar el estado del insumo.');
    } finally {
      setChangingStatus(false);
    }
  };

  const updateField = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  return (
    <Layout title="Catálogo de Insumos" subtitle="Materias primas del taller: stock, costos y proveedores">
      <div className="page-stack">
        {flash && <AlertMessage type={flash.type} onClose={clearFlash}>{flash.text}</AlertMessage>}

        <div className="page-toolbar">
          <div className="toolbar-group">
            <div className="search-box">
              <Search size={18} color="#94a3b8" />
              <input
                type="text"
                placeholder="Buscar insumo por nombre..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
              />
            </div>
            <div className="filter-input-wrap">
              <label htmlFor="supplies-status">Estado:</label>
              <select id="supplies-status" value={filterActive} onChange={(e) => setFilterActive(e.target.value)}>
                <option value="true">Solo Activos</option>
                <option value="false">Solo Inactivos</option>
                <option value="all">Todos</option>
              </select>
            </div>
          </div>

          {isAdmin && (
            <button onClick={openCreateModal} className="btn-primary">
              <Plus size={18} /> Nuevo Insumo
            </button>
          )}
        </div>

        <div className="table-card">
          <table className="custom-table table-stack">
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Proveedor</th>
                <th>Stock Actual</th>
                <th>Stock Mínimo</th>
                <th className="col-right">Costo Unit.</th>
                <th>Estado</th>
                <th className="col-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="table-empty">Cargando inventario de insumos...</td></tr>
              ) : supplies.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-empty">
                    <div className="table-empty-content">
                      <Layers size={32} color="#64748b" />
                      <span>Sin resultados para la búsqueda realizada.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                pageItems.map((item) => (
                  <tr key={item.id_supply}>
                    <td className="col-main">
                      <div className="cell-title">{item.name}</div>
                      {item.description && <div className="cell-subtitle">{item.description}</div>}
                    </td>
                    <td data-label="Proveedor">{item.provider || <span className="cell-muted">Sin asignar</span>}</td>
                    <td data-label="Stock Actual"><StockBadge supply={item} /></td>
                    <td data-label="Stock Mínimo" className="nowrap">{formatQty(item.minimum_stock)} {item.unit_of_measurement}</td>
                    <td data-label="Costo Unit." className="col-right nowrap cell-title">{formatMoney(item.unit_cost)}</td>
                    <td data-label="Estado">
                      <span className={`pill ${item.is_active ? 'pill-active' : 'pill-inactive'}`}>
                        {item.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="col-right">
                      <div className="row-actions">
                        <button onClick={() => setDetailSupply(item)} className="btn-action-icon btn-action-view" title="Ver ficha">
                          <Eye size={16} />
                        </button>
                        {isAdmin && item.is_active && (
                          <button onClick={() => openEditModal(item)} className="btn-action-icon btn-action-edit" title="Editar insumo">
                            <Pencil size={15} />
                          </button>
                        )}
                        {isAdmin && (
                          item.is_active ? (
                            <button onClick={() => setStatusTarget(item)} className="btn-action-icon btn-action-cancel" title="Dar de baja">
                              <Ban size={15} />
                            </button>
                          ) : (
                            <button onClick={() => setStatusTarget(item)} className="btn-action-icon btn-action-activate" title="Reactivar">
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
          {!loading && <Pagination {...paginationProps} itemLabel="insumos" />}
        </div>

        {showFormModal && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header">
                <h3 className="modal-title">{isEditing ? `Editar Insumo: ${formData.name}` : 'Registrar Nuevo Insumo'}</h3>
                <button onClick={() => setShowFormModal(false)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSave} noValidate>
                <div className="modal-body">
                  <AlertMessage type="error">{formError}</AlertMessage>

                  <div className="form-group">
                    <label>Nombre del Insumo *</label>
                    <input type="text" className="form-control" value={formData.name} onChange={updateField('name')} autoFocus />
                  </div>

                  <div className="form-group">
                    <label>Descripción / Notas de Uso</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      placeholder="Gramaje, colores, marcas recomendadas..."
                      value={formData.description}
                      onChange={updateField('description')}
                    />
                  </div>

                  <div className="form-group">
                    <label>Proveedor *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ej: Distribuidora Gráfica"
                      value={formData.provider}
                      onChange={updateField('provider')}
                    />
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label>Unidad de Medida</label>
                      <select className="form-control" value={formData.unit_of_measurement} onChange={updateField('unit_of_measurement')}>
                        {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                        {formData.unit_of_measurement && !UNITS.some(u => u.value === formData.unit_of_measurement) && (
                          <option value={formData.unit_of_measurement}>{formData.unit_of_measurement}</option>
                        )}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Costo Unitario ($) *</label>
                      <input type="number" step="0.01" min="0.01" className="form-control" value={formData.unit_cost} onChange={updateField('unit_cost')} />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label>Stock Actual *</label>
                      <input type="number" step="0.01" min="0" className="form-control" value={formData.current_stock} onChange={updateField('current_stock')} />
                    </div>
                    <div className="form-group">
                      <label>Stock Mínimo de Alerta</label>
                      <input type="number" step="0.01" min="0" className="form-control" value={formData.minimum_stock} onChange={updateField('minimum_stock')} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" onClick={() => setShowFormModal(false)} className="btn-secondary">Cancelar</button>
                  <button type="submit" className="btn-primary" disabled={saving}>
                    <Save size={16} /> {saving ? 'Guardando...' : (isEditing ? 'Guardar Cambios' : 'Registrar Insumo')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {detailSupply && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <span className="modal-kicker">Ficha Técnica de Insumo</span>
                  <h3 className="modal-title">{detailSupply.name}</h3>
                </div>
                <button onClick={() => setDetailSupply(null)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body">
                <div className="detail-card">
                  <div className="detail-grid">
                    <div>
                      <div className="detail-label">Estado</div>
                      <div className="detail-value">
                        <span className={`pill ${detailSupply.is_active ? 'pill-active' : 'pill-inactive'}`}>
                          {detailSupply.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="detail-label">Proveedor</div>
                      <div className="detail-value">{detailSupply.provider || 'No especificado'}</div>
                    </div>
                  </div>
                  <div>
                    <div className="detail-label">Descripción</div>
                    <div className="detail-value">{detailSupply.description || 'Sin descripción adicional.'}</div>
                  </div>
                </div>

                <div className="detail-card">
                  <div className="detail-grid detail-grid-3">
                    <div>
                      <div className="detail-label">Stock Actual</div>
                      <div className="detail-value"><StockBadge supply={detailSupply} /></div>
                    </div>
                    <div>
                      <div className="detail-label">Stock Mínimo</div>
                      <div className="detail-value">{formatQty(detailSupply.minimum_stock)} {detailSupply.unit_of_measurement}</div>
                    </div>
                    <div>
                      <div className="detail-label">Costo Unitario</div>
                      <div className="detail-value">{formatMoney(detailSupply.unit_cost)}</div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="section-title">Trazabilidad</div>
                  <div className="detail-card">
                    <div className="detail-grid">
                      <div>
                        <div className="detail-label">Creado por</div>
                        <div className="detail-value">{detailSupply.creator_name || 'Sistema'}</div>
                        <div className="detail-value-sub">{formatDateTime(detailSupply.created_at)}</div>
                      </div>
                      <div>
                        <div className="detail-label">Última modificación</div>
                        <div className="detail-value">{detailSupply.modifier_name || 'Sin modificaciones'}</div>
                        <div className="detail-value-sub">{formatDateTime(detailSupply.updated_at)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                {isAdmin && detailSupply.is_active && (
                  <button onClick={() => openEditModal(detailSupply)} className="btn-primary">
                    <Pencil size={16} /> Editar Insumo
                  </button>
                )}
                <button onClick={() => setDetailSupply(null)} className="btn-secondary">Cerrar Ficha</button>
              </div>
            </div>
          </div>
        )}

        {statusTarget && (
          <ConfirmModal
            title={statusTarget.is_active ? 'Dar de baja insumo' : 'Reactivar insumo'}
            variant={statusTarget.is_active ? 'danger' : 'primary'}
            confirmLabel={statusTarget.is_active ? 'Dar de Baja' : 'Reactivar'}
            loading={changingStatus}
            onConfirm={handleConfirmStatus}
            onCancel={() => setStatusTarget(null)}
          >
            {statusTarget.is_active ? (
              <p>
                El insumo <strong>{statusTarget.name}</strong> dejará de aparecer en el listado de activos y en las alertas de stock.
                No se borra: queda en el historial y se puede reactivar.
              </p>
            ) : (
              <>
                <p>El insumo <strong>{statusTarget.name}</strong> volverá a estar disponible y a contar en las alertas de stock.</p>
                {parseFloat(statusTarget.current_stock) === 0 && (
                  <AlertMessage type="warning">
                    El insumo tiene stock 0: se reactivará igual y aparecerá en las alertas de stock crítico hasta que se cargue mercadería.
                  </AlertMessage>
                )}
              </>
            )}
          </ConfirmModal>
        )}
      </div>
    </Layout>
  );
};

export default Insumos;
