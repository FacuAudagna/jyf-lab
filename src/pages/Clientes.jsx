import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, Eye, Pencil, UserX, UserCheck, Users, X, ExternalLink, PackageCheck, Heart
} from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import CustomerFormModal from '../components/CustomerFormModal';
import OrderDetailModal from '../components/OrderDetailModal';
import usePagination from '../hooks/usePagination';
import useFlash from '../hooks/useFlash';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime, formatMoney, formatQty } from '../utils/format';
import './Pedidos.css';
import './Clientes.css';

const PAGE_SIZE = 10;

const Clientes = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const navigate = useNavigate();
  const { flash, showFlash, clearFlash } = useFlash();

  const [customers, setCustomers] = useState([]);
  const [productsCatalog, setProductsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('true'); // Activos por defecto

  const { pageItems: currentCustomers, setPage, paginationProps } = usePagination(customers, PAGE_SIZE);

  // Modal Crear / Editar
  const [formModal, setFormModal] = useState(null); // { mode: 'create' | 'edit', customer }

  // Modal Ficha de Cliente
  const [detailCustomer, setDetailCustomer] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [historyTab, setHistoryTab] = useState('delivered'); // 'delivered' | 'all'

  // Ficha técnica de orden abierta desde historial del cliente
  const [viewOrderId, setViewOrderId] = useState(null);

  // Modal Baja lógica / Reactivación (solo Admin)
  const [statusTarget, setStatusTarget] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const fetchSeq = useRef(0);
  const fetchCustomers = useCallback(async () => {
    const seq = ++fetchSeq.current;
    setLoading(true);
    try {
      const params = { search };
      if (statusFilter !== 'all') params.is_active = statusFilter;
      const res = await axios.get('/api/customers', { params });
      if (seq !== fetchSeq.current) return;
      setCustomers(res.data);
      setPage(1);
    } catch (err) {
      if (seq !== fetchSeq.current) return;
      showFlash('error', err.response?.data?.error || 'Error al consultar la lista de clientes.');
    } finally {
      if (seq === fetchSeq.current) setLoading(false);
    }
  }, [search, statusFilter, setPage, showFlash]);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await axios.get('/api/products');
      setProductsCatalog(res.data);
    } catch (err) {
      console.error('Error al cargar catálogo de productos:', err);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleOpenDetail = async (idCustomer) => {
    setLoadingDetail(true);
    setHistoryTab('delivered');
    setDetailCustomer({ id_customer: idCustomer, _loading: true });
    try {
      const res = await axios.get(`/api/customers/${idCustomer}`);
      setDetailCustomer(res.data);
    } catch (err) {
      setDetailCustomer(null);
      showFlash('error', err.response?.data?.error || 'No se pudo consultar la ficha del cliente.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleOpenEdit = async (cust) => {
    try {
      const res = await axios.get(`/api/customers/${cust.id_customer}`);
      setFormModal({ mode: 'edit', customer: res.data });
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'No se pudieron cargar los datos del cliente.');
    }
  };

  const handleFormSaved = (data) => {
    const editedId = formModal?.mode === 'edit' ? formModal.customer?.id_customer : null;
    setFormModal(null);
    const notice = data.name_changed
      ? `${data.message} Los comprobantes PDF que se reemitan mostrarán el nombre actualizado.`
      : data.message;
    showFlash('success', notice, 9000);
    fetchCustomers();
    if (editedId && detailCustomer?.id_customer === editedId) {
      handleOpenDetail(editedId);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusTarget) return;
    setTogglingStatus(true);
    try {
      const nextActive = !statusTarget.is_active;
      const res = await axios.patch(`/api/customers/${statusTarget.id_customer}/status`, { is_active: nextActive });
      showFlash('success', res.data.message, 8000);
      const changedId = statusTarget.id_customer;
      setStatusTarget(null);
      fetchCustomers();
      if (detailCustomer?.id_customer === changedId) {
        handleOpenDetail(changedId);
      }
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'Error al cambiar el estado del cliente.');
      setStatusTarget(null);
    } finally {
      setTogglingStatus(false);
    }
  };

  const fullName = (c) => `${c?.name || ''} ${c?.last_name || ''}`.trim();

  return (
    <Layout title="Gestión de Clientes" subtitle="Alta, consulta, preferencias e historial de compras entregadas">
      <div className="page-stack">
        {flash && <AlertMessage type={flash.type} onClose={clearFlash}>{flash.text}</AlertMessage>}

        <div className="filters-bar">
          <div className="filters-row" style={{ justifyContent: 'space-between' }}>
            <div className="filter-input-wrap filter-search">
              <Search size={16} color="#94a3b8" />
              <input
                type="text"
                placeholder="Buscar por nombre, razón social, apellido, teléfono o correo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div className="filter-input-wrap">
              <label htmlFor="customers-status">Estado:</label>
              <select id="customers-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="true">Solo Activos</option>
                <option value="false">Solo Inactivos</option>
                <option value="all">Todos</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setFormModal({ mode: 'create', customer: null })}
              className="btn-primary"
            >
              <Plus size={18} /> Nuevo Cliente
            </button>
          </div>
        </div>

        <div className="table-card">
          <table className="custom-table table-stack">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Correo</th>
                <th className="col-right">Pedidos / Entregadas</th>
                <th>Estado</th>
                <th className="col-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="table-empty">Cargando clientes...</td></tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="table-empty">
                    <div className="table-empty-content">
                      <Users size={32} color="#64748b" />
                      <span>No hay clientes que coincidan con los filtros seleccionados.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                currentCustomers.map((c) => (
                  <tr key={c.id_customer}>
                    <td className="cell-title">
                      {fullName(c)}
                      {c.preferences?.tipo && (
                        <span className="stock-tag stock-tag-kept" style={{ marginLeft: '8px' }}>
                          {c.preferences.tipo}
                        </span>
                      )}
                    </td>
                    <td data-label="Teléfono">{c.phone || '—'}</td>
                    <td data-label="Correo" className="cell-muted">{c.email || 'Sin correo'}</td>
                    <td data-label="Pedidos / Entregadas" className="col-right">
                      <span>{c.orders_count}</span>
                      <span className="cell-muted"> / </span>
                      <strong style={{ color: '#34d399' }}>{c.delivered_count}</strong>
                    </td>
                    <td data-label="Estado">
                      <span className={`pill ${c.is_active ? 'pill-active' : 'pill-inactive'}`}>
                        {c.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="col-right">
                      <div className="row-actions">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(c.id_customer)}
                          className="btn-action-icon btn-action-view"
                          title="Ver ficha e historial"
                        >
                          <Eye size={16} />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            className="btn-action-icon btn-action-edit"
                            title="Editar cliente"
                          >
                            <Pencil size={15} />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setStatusTarget(c)}
                            className={`btn-action-icon ${c.is_active ? 'btn-action-cancel' : 'btn-action-activate'}`}
                            title={c.is_active ? 'Desactivar cliente (baja lógica)' : 'Reactivar cliente'}
                          >
                            {c.is_active ? <UserX size={15} /> : <UserCheck size={15} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {!loading && <Pagination {...paginationProps} itemLabel="clientes" />}
        </div>

        {/* MODAL CREAR / EDITAR CLIENTE */}
        {formModal && (
          <CustomerFormModal
            mode={formModal.mode}
            initialCustomer={formModal.customer}
            productsCatalog={productsCatalog}
            onClose={() => setFormModal(null)}
            onSaved={handleFormSaved}
          />
        )}

        {/* MODAL FICHA DE CLIENTE */}
        {detailCustomer && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: '820px' }}>
              <div className="modal-header">
                <div>
                  <h3 className="modal-title">
                    {detailCustomer._loading ? 'Cargando ficha...' : `Ficha de Cliente: ${fullName(detailCustomer)}`}
                  </h3>
                  {!detailCustomer._loading && (
                    <div style={{ marginTop: '4px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={`pill ${detailCustomer.is_active ? 'pill-active' : 'pill-inactive'}`}>
                        {detailCustomer.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                      {detailCustomer.preferences?.tipo && (
                        <span className="stock-tag stock-tag-kept">Tipo: {detailCustomer.preferences.tipo}</span>
                      )}
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => setDetailCustomer(null)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>

              <div className="modal-body">
                {loadingDetail || detailCustomer._loading ? (
                  <p style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>Cargando datos del cliente...</p>
                ) : (
                  <>
                    <div className="detail-card">
                      <div className="detail-grid">
                        <div>
                          <div className="detail-label">Nombre / Razón Social:</div>
                          <div className="detail-value">{fullName(detailCustomer)}</div>
                        </div>
                        <div>
                          <div className="detail-label">Teléfono:</div>
                          <div className="detail-value">{detailCustomer.phone || 'No registrado'}</div>
                        </div>
                        <div>
                          <div className="detail-label">Correo Electrónico:</div>
                          <div className="detail-value">{detailCustomer.email || 'No registrado'}</div>
                        </div>
                        <div>
                          <div className="detail-label">Fecha de Alta:</div>
                          <div className="detail-value">{formatDateTime(detailCustomer.registration_date)}</div>
                        </div>
                        <div>
                          <div className="detail-label">Última Actualización:</div>
                          <div className="detail-value">{detailCustomer.updated_at ? formatDateTime(detailCustomer.updated_at) : '—'}</div>
                        </div>
                        <div>
                          <div className="detail-label">Pedidos / Compras Entregadas:</div>
                          <div className="detail-value">
                            {detailCustomer.orders_count} pedido(s) · <strong style={{ color: '#34d399' }}>{detailCustomer.delivered_count} entregada(s)</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Sección 1: Preferencias declaradas (separadas de compras entregadas) */}
                    <div>
                      <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Heart size={15} color="#f472b6" /> Productos de interés (preferencias declaradas)
                      </div>
                      <div className="detail-card" style={{ padding: '12px 14px' }}>
                        {detailCustomer.favorite_products?.length > 0 ? (
                          <div className="customer-pref-chips">
                            {detailCustomer.favorite_products.map(p => (
                              <span key={p.id_product} className="customer-pref-chip">
                                {p.name}
                                {!p.is_active && <span className="stock-tag stock-tag-review">Inactivo</span>}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="cell-muted" style={{ fontSize: '13px' }}>Sin productos de interés declarados.</span>
                        )}
                        {detailCustomer.preferences?.notes && (
                          <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '13px', color: '#cbd5e1' }}>
                            <strong>Notas:</strong> {detailCustomer.preferences.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Sección 2: Compras entregadas e historial de pedidos */}
                    <div>
                      <div className="customer-history-tabs">
                        <div className="customer-tab-group">
                          <button
                            type="button"
                            className={`customer-tab-btn${historyTab === 'delivered' ? ' active' : ''}`}
                            onClick={() => setHistoryTab('delivered')}
                          >
                            <PackageCheck size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
                            Compras entregadas ({detailCustomer.delivered_count})
                          </button>
                          <button
                            type="button"
                            className={`customer-tab-btn${historyTab === 'all' ? ' active' : ''}`}
                            onClick={() => setHistoryTab('all')}
                          >
                            Todos los pedidos ({detailCustomer.orders_count})
                          </button>
                        </div>

                        <button
                          type="button"
                          className="action-btn"
                          onClick={() => {
                            const id = detailCustomer.id_customer;
                            setDetailCustomer(null);
                            navigate(`/informes?vista=seguimiento&customer=${id}`);
                          }}
                        >
                          <ExternalLink size={14} /> Ver seguimiento en Informes (HU25)
                        </button>
                      </div>

                      {historyTab === 'delivered' ? (
                        detailCustomer.delivered_orders?.length === 0 ? (
                          <p className="form-hint">Este cliente todavía no tiene compras en estado Entregado.</p>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {detailCustomer.delivered_products_summary?.length > 0 && (
                              <div className="detail-card" style={{ padding: '10px 14px' }}>
                                <div className="detail-label" style={{ marginBottom: '6px' }}>Productos adquiridos (órdenes entregadas):</div>
                                <div className="customer-pref-chips">
                                  {detailCustomer.delivered_products_summary.map(ps => (
                                    <span key={ps.id_product} className="customer-pref-chip" style={{ background: 'rgba(16,185,129,0.14)', borderColor: 'rgba(16,185,129,0.35)', color: '#a7f3d0' }}>
                                      {ps.product_name}: {formatQty(ps.total_quantity)} {ps.unit_of_measurement} ({ps.orders_count} {ps.orders_count === 1 ? 'compra' : 'compras'})
                                      {!ps.product_is_active && <span className="stock-tag stock-tag-review">Inactivo</span>}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {detailCustomer.delivered_orders.map(ord => (
                              <div key={ord.id_order} className="delivered-order-card">
                                <div className="delivered-order-head">
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                    <strong className="order-number-cell">{ord.order_number}</strong>
                                    <StatusBadge status={ord.status} />
                                    <span className="cell-muted" style={{ fontSize: '12px' }}>
                                      Alta: {formatDate(ord.creation_date)} · Entrega: {formatDate(ord.delivery_date)}
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <strong style={{ color: '#a5b4fc' }}>{formatMoney(ord.total_budgeted)}</strong>
                                    <button
                                      type="button"
                                      className="action-btn"
                                      onClick={() => setViewOrderId(ord.id_order)}
                                    >
                                      <Eye size={14} /> Ver ficha / PDF
                                    </button>
                                  </div>
                                </div>
                                {ord.items?.length > 0 && (
                                  <ul className="compact-list" style={{ margin: 0, fontSize: '12.5px', color: '#cbd5e1' }}>
                                    {ord.items.map(it => (
                                      <li key={it.id_order_product}>
                                        <strong>{formatQty(it.quantity)} {it.unit_of_measurement}</strong> de {it.product_name}
                                        {!it.product_is_active && ' (inactivo)'} — {formatMoney(it.unit_price_applied)} c/u ({formatMoney(it.subtotal)})
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            ))}
                          </div>
                        )
                      ) : (
                        detailCustomer.orders?.length === 0 ? (
                          <p className="form-hint">Este cliente todavía no tiene pedidos registrados.</p>
                        ) : (
                          <div className="mini-table-wrap">
                            <table className="mini-table" style={{ minWidth: '580px' }}>
                              <thead>
                                <tr>
                                  <th>N° ORDEN</th>
                                  <th>ALTA</th>
                                  <th>ENTREGA</th>
                                  <th>ESTADO</th>
                                  <th className="col-right">TOTAL</th>
                                  <th className="col-right">FICHA</th>
                                </tr>
                              </thead>
                              <tbody>
                                {detailCustomer.orders.map(ord => (
                                  <tr key={ord.id_order}>
                                    <td className="order-number-cell">{ord.order_number}</td>
                                    <td>{formatDate(ord.creation_date)}</td>
                                    <td>{formatDate(ord.delivery_date)}</td>
                                    <td><StatusBadge status={ord.status} /></td>
                                    <td className="col-right" style={{ fontWeight: 600, color: '#a5b4fc' }}>{formatMoney(ord.total_budgeted)}</td>
                                    <td className="col-right">
                                      <button
                                        type="button"
                                        className="btn-action-icon btn-action-view"
                                        title={`Ver ficha de ${ord.order_number}`}
                                        onClick={() => setViewOrderId(ord.id_order)}
                                      >
                                        <Eye size={15} />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="modal-footer modal-footer-split">
                <div>
                  {isAdmin && !detailCustomer._loading && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setFormModal({ mode: 'edit', customer: detailCustomer })}
                    >
                      <Pencil size={15} /> Editar Cliente
                    </button>
                  )}
                </div>
                <button type="button" onClick={() => setDetailCustomer(null)} className="btn-secondary">Cerrar</button>
              </div>
            </div>
          </div>
        )}

        {/* FICHA TÉCNICA DE ORDEN DESDE HISTORIAL DEL CLIENTE */}
        {viewOrderId && (
          <OrderDetailModal
            orderId={viewOrderId}
            onClose={() => setViewOrderId(null)}
            onLoadError={(msg) => { setViewOrderId(null); showFlash('error', msg); }}
          />
        )}

        {/* CONFIRMACIÓN DE BAJA LÓGICA / REACTIVACIÓN (ADMIN) */}
        {statusTarget && (
          <ConfirmModal
            title={statusTarget.is_active ? 'Desactivar cliente' : 'Reactivar cliente'}
            confirmLabel={statusTarget.is_active ? 'Desactivar' : 'Reactivar'}
            variant={statusTarget.is_active ? 'danger' : 'primary'}
            loading={togglingStatus}
            onConfirm={handleConfirmToggleStatus}
            onCancel={() => setStatusTarget(null)}
          >
            {statusTarget.is_active ? (
              <p style={{ margin: 0, lineHeight: 1.5 }}>
                ¿Deseás desactivar a <strong>{fullName(statusTarget)}</strong>?
                No podrá seleccionarse para nuevas órdenes, pero se conservará todo su historial de pedidos, compras entregadas e informes.
              </p>
            ) : (
              <p style={{ margin: 0, lineHeight: 1.5 }}>
                ¿Deseás reactivar a <strong>{fullName(statusTarget)}</strong>? Volverá a estar disponible para nuevas órdenes de trabajo.
              </p>
            )}
          </ConfirmModal>
        )}
      </div>
    </Layout>
  );
};

export default Clientes;
