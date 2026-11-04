import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, Eye, Pencil, FastForward, Ban, Trash2,
  FileText, AlertTriangle, CheckCircle2, Palette, Cog, Truck, Clock,
  RotateCcw, X, UserPlus, ArrowRight, ArrowLeft, Save, Info
} from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import ConfirmModal from '../components/ConfirmModal';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import usePagination from '../hooks/usePagination';
import useFlash from '../hooks/useFlash';
import { useAuth } from '../context/AuthContext';
import {
  formatMoney, formatQty, formatDate, formatDateTime, formatStepDate, toInputDate, daysFromToday
} from '../utils/format';
import {
  STATUS_FLOW, NEXT_STATUS, STATUS_COLORS, statusLabel
} from '../utils/orderStatus';
import './Pedidos.css';

const PAGE_SIZE = 5;
// Por debajo de este largo el motivo se considera insuficiente y se advierte (no se bloquea)
const RECOMMENDED_REASON_LENGTH = 10;
const IN_PROGRESS_STATUSES = ['pendiente', 'en_diseno', 'en_produccion'];
const STOCK_CONSUMED_STATUSES = ['en_produccion', 'completado', 'entregado'];
const STATUS_ICONS = { pendiente: Clock, en_diseno: Palette, en_produccion: Cog, completado: CheckCircle2, entregado: Truck };

const statusPillStyle = (status) => ({
  background: `${STATUS_COLORS[status]}22`,
  color: STATUS_COLORS[status],
  border: `1px solid ${STATUS_COLORS[status]}55`
});

const EMPTY_QUICK_CLIENT = { name: '', phone: '', email: '' };

const Pedidos = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { flash, showFlash, clearFlash } = useFlash();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros (HU19)
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateType, setDateType] = useState('creation');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { pageItems: currentOrders, setPage, paginationProps } = usePagination(orders, PAGE_SIZE);

  // Catálogos auxiliares
  const [customers, setCustomers] = useState([]);
  const [productsCatalog, setProductsCatalog] = useState([]);

  // Alta / Edición de Pedido (HU20)
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [orderForm, setOrderForm] = useState({ id_order: '', id_customer: '', delivery_date: '', observaciones: '', items: [] });
  const [orderFormError, setOrderFormError] = useState('');
  const [orderFormNotice, setOrderFormNotice] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [pastDateWarning, setPastDateWarning] = useState('');

  // Ficha Técnica (HU21)
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailOrder, setDetailOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Transición de Estados (HU22)
  const [statusTargetOrder, setStatusTargetOrder] = useState(null);
  const [statusNotes, setStatusNotes] = useState('');
  const [statusAction, setStatusAction] = useState('advance');
  const [statusHistory, setStatusHistory] = useState([]);
  const [revertTargets, setRevertTargets] = useState([]);
  const [revertTarget, setRevertTarget] = useState('');
  const [statusError, setStatusError] = useState('');
  const [advancingStatus, setAdvancingStatus] = useState(false);

  // Advertencia de Stock Insuficiente (HU23): { order, items, retry } donde retry reenvía con confirmación
  const [missingStockData, setMissingStockData] = useState(null);
  const [forcingStock, setForcingStock] = useState(false);

  // Cancelación de Pedido (HU24)
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelRefundItems, setCancelRefundItems] = useState([]);
  const [cancelError, setCancelError] = useState('');
  const [cancellingOrder, setCancellingOrder] = useState(false);

  // Alta Rápida de Cliente
  const [showQuickClientModal, setShowQuickClientModal] = useState(false);
  const [quickClientForm, setQuickClientForm] = useState(EMPTY_QUICK_CLIENT);
  const [quickClientError, setQuickClientError] = useState('');
  const [savingQuickClient, setSavingQuickClient] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/orders', {
        params: { search, status: statusFilter, date_type: dateType, from: fromDate, to: toDate }
      });
      setOrders(res.data);
      setPage(1);
    } catch (err) {
      console.error(err);
      showFlash('error', 'Error al consultar las órdenes de trabajo.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, dateType, fromDate, toDate, setPage, showFlash]);

  const fetchAuxData = async () => {
    try {
      const [custRes, prodRes] = await Promise.all([
        axios.get('/api/customers'),
        axios.get('/api/products', { params: { is_active: 'true' } })
      ]);
      setCustomers(custRes.data);
      setProductsCatalog(prodRes.data);
    } catch (err) {
      console.error('Error al cargar datos auxiliares:', err);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    fetchAuxData();
  }, []);

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setDateType('creation');
    setFromDate('');
    setToDate('');
  };

  // ── Alta / Edición (HU20) ──
  const handleOpenCreateOrder = () => {
    setIsEditingOrder(false);
    const suggested = new Date();
    suggested.setDate(suggested.getDate() + 3);

    const first = productsCatalog[0];
    const initialItem = first ? {
      id_product: first.id_product,
      name: first.name,
      unit_of_measurement: first.unit_of_measurement || 'unid.',
      unit_price: parseFloat(first.price),
      quantity: 1,
      subtotal: parseFloat(first.price)
    } : null;

    setOrderForm({
      id_order: '',
      order_number: '',
      id_customer: '',
      delivery_date: toInputDate(suggested),
      observaciones: '',
      items: initialItem ? [initialItem] : [],
      frozenPrices: {}
    });
    setOrderFormError('');
    setOrderFormNotice('');
    setShowOrderModal(true);
  };

  const handleOpenEditOrder = async (order) => {
    if (order.status !== 'pendiente') return;
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      const data = res.data;
      const formattedItems = data.items.map(it => ({
        id_product: it.id_product,
        name: it.product_name,
        unit_of_measurement: it.unit_of_measurement,
        unit_price: parseFloat(it.unit_price_applied),
        quantity: parseFloat(it.quantity),
        subtotal: parseFloat(it.subtotal)
      }));

      setIsEditingOrder(true);
      setOrderForm({
        id_order: data.id_order,
        order_number: data.order_number,
        id_customer: data.id_customer,
        delivery_date: data.delivery_date ? toInputDate(data.delivery_date) : '',
        original_delivery_date: data.delivery_date ? toInputDate(data.delivery_date) : '',
        observaciones: data.observaciones || '',
        items: formattedItems,
        frozenPrices: Object.fromEntries(formattedItems.map(it => [it.id_product, it.unit_price]))
      });
      setOrderFormError('');
      setOrderFormNotice('');
      setShowOrderModal(true);
    } catch (err) {
      console.error(err);
      showFlash('error', err.response?.data?.error || 'Error al cargar los datos del pedido para edición.');
    }
  };

  const handleAddItemRow = () => {
    const usedIds = new Set(orderForm.items.map(it => it.id_product));
    const defaultProd = productsCatalog.find(p => !usedIds.has(p.id_product));
    if (!defaultProd) {
      setOrderFormError('Todos los productos activos del catálogo ya están en la orden. Ajustá las cantidades de los renglones existentes.');
      return;
    }
    const unitPrice = orderForm.frozenPrices?.[defaultProd.id_product] ?? parseFloat(defaultProd.price);
    setOrderForm(prev => ({
      ...prev,
      items: [...prev.items, {
        id_product: defaultProd.id_product,
        name: defaultProd.name,
        unit_of_measurement: defaultProd.unit_of_measurement || 'unid.',
        unit_price: unitPrice,
        quantity: 1,
        subtotal: unitPrice
      }]
    }));
  };

  const handleRemoveItemRow = (index) => {
    setOrderForm(prev => ({ ...prev, items: prev.items.filter((_, idx) => idx !== index) }));
  };

  const handleProductChange = (index, productId) => {
    const selectedProd = productsCatalog.find(p => p.id_product === parseInt(productId));
    if (!selectedProd) return;
    setOrderForm(prev => {
      const unitPrice = prev.frozenPrices?.[selectedProd.id_product] ?? parseFloat(selectedProd.price);
      const items = prev.items.map((item, idx) => idx !== index ? item : {
        ...item,
        id_product: selectedProd.id_product,
        name: selectedProd.name,
        unit_of_measurement: selectedProd.unit_of_measurement || 'unid.',
        unit_price: unitPrice,
        subtotal: item.quantity * unitPrice
      });
      return { ...prev, items };
    });
  };

  const handleQuantityChange = (index, value) => {
    const qty = parseFloat(value) || 0;
    setOrderForm(prev => ({
      ...prev,
      items: prev.items.map((item, idx) => idx !== index ? item : { ...item, quantity: qty, subtotal: qty * item.unit_price })
    }));
  };

  const totalBudgeted = orderForm.items.reduce((acc, it) => acc + (it.subtotal || 0), 0);

  // En la edición, conservar la fecha original de una orden atrasada no requiere confirmación
  const isPastDeliveryDate = orderForm.delivery_date
    && orderForm.delivery_date < toInputDate(new Date())
    && orderForm.delivery_date !== orderForm.original_delivery_date;

  const saveOrder = async (confirmPastDate) => {
    setSubmittingOrder(true);
    setOrderFormError('');
    try {
      const payload = {
        id_customer: orderForm.id_customer,
        delivery_date: orderForm.delivery_date,
        observaciones: orderForm.observaciones,
        items: orderForm.items.map(it => ({ id_product: it.id_product, quantity: it.quantity })),
        confirm_past_date: confirmPastDate
      };
      const res = isEditingOrder
        ? await axios.put(`/api/orders/${orderForm.id_order}`, payload)
        : await axios.post('/api/orders', payload);
      setPastDateWarning('');
      showFlash('success', res.data.message || 'Orden guardada correctamente.');
      setShowOrderModal(false);
      fetchOrders();
    } catch (err) {
      if (err.response?.data?.code === 'PAST_DELIVERY_DATE') {
        setPastDateWarning(err.response.data.warning);
      } else {
        setPastDateWarning('');
        setOrderFormError(err.response?.data?.error || 'Error al guardar la orden.');
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!orderForm.id_customer) {
      setOrderFormError('Seleccioná un cliente o registralo con "+ Nuevo Cliente".');
      return;
    }
    if (!orderForm.delivery_date) {
      setOrderFormError('Indicá la fecha estimada de entrega.');
      return;
    }
    if (orderForm.items.length === 0) {
      setOrderFormError('Agregá al menos un producto a la orden.');
      return;
    }
    if (orderForm.items.some(it => !(it.quantity > 0))) {
      setOrderFormError('Las cantidades deben ser mayores a cero.');
      return;
    }
    if (isPastDeliveryDate) {
      setOrderFormError('');
      setPastDateWarning('La fecha estimada de entrega es anterior a hoy. ¿Querés guardar la orden igual?');
      return;
    }
    await saveOrder(false);
  };

  // ── Ficha Técnica (HU21) ──
  const handleOpenDetailModal = async (order) => {
    setShowDetailModal(true);
    setDetailOrder(null);
    setDetailError('');
    setLoadingDetail(true);
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      setDetailOrder(res.data);
    } catch (err) {
      console.error(err);
      setShowDetailModal(false);
      showFlash('error', err.response?.data?.error || 'Error al consultar la ficha técnica.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDownloadPdf = async (orderId, orderNumber) => {
    setDownloadingPdf(true);
    setDetailError('');
    try {
      const res = await axios.get(`/api/orders/${orderId}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `comprobante-${orderNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error al descargar PDF:', err);
      setDetailError('No se pudo generar el comprobante en PDF. Intentá nuevamente.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  // ── Transición de Estados (HU22) ──
  const handleOpenStatusModal = async (order) => {
    setStatusTargetOrder(order);
    setStatusNotes('');
    setStatusAction(NEXT_STATUS[order.status] ? 'advance' : 'revert');
    setStatusHistory([]);
    setRevertTargets([]);
    setRevertTarget('');
    setStatusError('');
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      const targets = res.data.revert_targets || [];
      setStatusHistory(res.data.history || []);
      setRevertTargets(targets);
      setRevertTarget(targets[targets.length - 1] || '');
    } catch (err) {
      console.error('Error al cargar el historial de estados:', err);
    }
  };

  // Mensaje final tras un cambio de estado: stock reintegrado, crítico o negativo
  const showStatusResult = (data) => {
    let msg = data.message;
    if (data.refunded_items?.length > 0) {
      msg += ` Se reintegró al stock: ${data.refunded_items.map(it => `${formatQty(it.quantity)} ${it.unit} de ${it.name}`).join(', ')}.`;
    }
    if (data.critical_warnings?.length > 0) {
      const detail = data.critical_warnings.map(w => `${w.name} (quedan ${formatQty(w.current_stock)})`).join(', ');
      showFlash('warning', `${msg} Atención: quedaron en stock crítico ${detail}.`, 10000);
    } else {
      showFlash('success', msg);
    }
  };

  // Ejecuta el cambio de estado; si falta stock, abre la advertencia con la opción de confirmar igual
  const runStatusRequest = async (order, request) => {
    try {
      const res = await request(false);
      showStatusResult(res.data);
      setStatusTargetOrder(null);
      fetchOrders();
    } catch (err) {
      if (err.response?.data?.code === 'INSUFFICIENT_STOCK') {
        setStatusTargetOrder(null);
        setMissingStockData({
          order,
          items: err.response.data.stock_check || err.response.data.missing,
          retry: request
        });
      } else {
        setStatusError(err.response?.data?.error || 'Error al cambiar el estado de la orden.');
      }
    }
  };

  const handleConfirmStatusChange = async () => {
    const order = statusTargetOrder;
    if (!order) return;

    if (statusAction === 'cancel') {
      const notes = statusNotes;
      setStatusTargetOrder(null);
      await handleOpenCancelModal(order, notes);
      return;
    }

    setAdvancingStatus(true);
    setStatusError('');
    const notes = statusNotes;
    const request = statusAction === 'revert'
      ? (allowNegative) => axios.post(`/api/orders/${order.id_order}/revert`, {
        target_status: revertTarget,
        reason: notes,
        allow_negative_stock: allowNegative
      })
      : (allowNegative) => axios.patch(`/api/orders/${order.id_order}/status`, {
        next_status: NEXT_STATUS[order.status],
        notes,
        allow_negative_stock: allowNegative
      });
    await runStatusRequest(order, request);
    setAdvancingStatus(false);
  };

  const handleForceStockAdvance = async () => {
    if (!missingStockData?.retry) return;
    setForcingStock(true);
    try {
      const res = await missingStockData.retry(true);
      setMissingStockData(null);
      showStatusResult(res.data);
      fetchOrders();
    } catch (err) {
      setMissingStockData(null);
      showFlash('error', err.response?.data?.error || 'Error al cambiar el estado de la orden.');
    } finally {
      setForcingStock(false);
    }
  };

  // ── Cancelación (HU24) ──
  const handleOpenCancelModal = async (order, initialReason = '') => {
    if (order.status === 'entregado' || order.status === 'cancelado') return;
    setCancelTargetOrder(order);
    setCancelReason(initialReason);
    setCancelRefundItems([]);
    setCancelError('');

    if (order.status === 'en_produccion' || order.status === 'completado') {
      try {
        const res = await axios.get(`/api/orders/${order.id_order}`);
        setCancelRefundItems(res.data.items || []);
      } catch (err) {
        console.error('Error al cargar los productos a reintegrar:', err);
      }
    }
  };

  const handleConfirmCancelOrder = async () => {
    setCancellingOrder(true);
    setCancelError('');
    try {
      const res = await axios.post(`/api/orders/${cancelTargetOrder.id_order}/cancel`, {
        cancellation_reason: cancelReason
      });
      let msg = res.data.message;
      if (res.data.refunded_items?.length > 0) {
        msg += ` Se repuso el stock de: ${res.data.refunded_items.map(it => `${formatQty(it.quantity)} ${it.unit} de ${it.name}`).join(', ')}.`;
      }
      showFlash('success', msg);
      setCancelTargetOrder(null);
      fetchOrders();
    } catch (err) {
      setCancelError(err.response?.data?.error || 'Error al cancelar la orden.');
    } finally {
      setCancellingOrder(false);
    }
  };

  // ── Alta Rápida de Cliente ──
  const handleSaveQuickClient = async (e) => {
    e.preventDefault();
    if (!quickClientForm.name.trim() || !quickClientForm.phone.trim()) {
      setQuickClientError('El nombre y el teléfono son obligatorios.');
      return;
    }

    setSavingQuickClient(true);
    setQuickClientError('');
    try {
      const res = await axios.post('/api/customers', quickClientForm);
      const newCustomer = res.data.customer;
      setCustomers(prev => [...prev, newCustomer].sort((a, b) => a.name.localeCompare(b.name)));
      setOrderForm(prev => ({ ...prev, id_customer: newCustomer.id_customer }));
      setShowQuickClientModal(false);
      setQuickClientForm(EMPTY_QUICK_CLIENT);
      setOrderFormError('');
      setOrderFormNotice(res.data.message);
    } catch (err) {
      setQuickClientError(err.response?.data?.error || 'Error al registrar el cliente.');
    } finally {
      setSavingQuickClient(false);
    }
  };

  const hasFilters = search || statusFilter !== 'all' || fromDate || toDate;

  return (
    <Layout title="Órdenes de Trabajo y Pedidos" subtitle="Gestión integral de trabajos gráficos y seguimiento en taller">
      <div className="page-stack">
        {flash && <AlertMessage type={flash.type} onClose={clearFlash}>{flash.text}</AlertMessage>}

        {/* Barra de Filtros (HU19) */}
        <div className="filters-bar">
          <div className="filters-row" style={{ justifyContent: 'space-between' }}>
            <div className="filter-input-wrap filter-search">
              <Search size={16} color="#94a3b8" />
              <input
                type="text"
                placeholder="Buscar por cliente o N° de orden (ej: ORD-00104)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div className="filter-input-wrap">
              <label htmlFor="orders-status">Estado:</label>
              <select id="orders-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">Todos los estados</option>
                <option value="pendiente">Pendiente</option>
                <option value="en_diseno">En Diseño</option>
                <option value="en_produccion">En Producción</option>
                <option value="completado">Completado</option>
                <option value="entregado">Entregado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>

            <button onClick={handleOpenCreateOrder} className="btn-primary">
              <Plus size={18} /> Nueva Orden
            </button>
          </div>

          <div className="filters-row" style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
            <div className="filter-input-wrap">
              <label htmlFor="orders-date-type">Filtrar por:</label>
              <select id="orders-date-type" value={dateType} onChange={(e) => setDateType(e.target.value)}>
                <option value="creation">Fecha de Registro</option>
                <option value="delivery">Fecha de Entrega</option>
              </select>
            </div>
            <div className="filter-input-wrap">
              <label htmlFor="orders-from">Desde:</label>
              <input id="orders-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="filter-input-wrap">
              <label htmlFor="orders-to">Hasta:</label>
              <input id="orders-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            {hasFilters && (
              <button onClick={handleResetFilters} className="action-btn" style={{ padding: '8px 12px' }} title="Limpiar filtros">
                <RotateCcw size={14} /> Limpiar Filtros
              </button>
            )}
          </div>
        </div>

        {/* Tabla de Órdenes (HU19) */}
        <div className="table-card">
          <table className="custom-table orders-table table-stack">
            <thead>
              <tr>
                <th>N° Orden</th>
                <th>Cliente</th>
                <th>Fecha Reg.</th>
                <th>Entrega</th>
                <th>Total ($)</th>
                <th>Estado</th>
                <th className="col-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="table-empty">Cargando órdenes de trabajo...</td></tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-empty">
                    <div className="table-empty-content">
                      <FileText size={32} color="#64748b" />
                      <span>Sin resultados para los filtros seleccionados.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                currentOrders.map((ord) => {
                  const isPending = ord.status === 'pendiente';
                  const isTerminal = ord.status === 'entregado' || ord.status === 'cancelado';
                  const clientName = `${ord.customer_name || ''} ${ord.customer_last_name || ''}`.trim();
                  const daysLeft = daysFromToday(ord.delivery_date);
                  const isOverdue = IN_PROGRESS_STATUSES.includes(ord.status) && daysLeft < 0;

                  return (
                    <tr key={ord.id_order}>
                      <td className="order-number-cell">{ord.order_number}</td>
                      <td data-label="Cliente" style={{ color: '#e2e8f0', fontWeight: 500 }}>{clientName}</td>
                      <td data-label="Fecha Reg.">{formatDate(ord.creation_date)}</td>
                      <td data-label="Entrega" style={{ color: '#c4b5fd' }}>
                        {formatDate(ord.delivery_date)}
                        {isOverdue && (
                          <span className="overdue-tag">
                            Atrasado {-daysLeft} {daysLeft === -1 ? 'día' : 'días'}
                          </span>
                        )}
                      </td>
                      <td data-label="Total ($)" className="cell-title">{formatMoney(ord.total_budgeted)}</td>
                      <td data-label="Estado"><StatusBadge status={ord.status} /></td>
                      <td className="col-right">
                        <div className="row-actions">
                          <button onClick={() => handleOpenDetailModal(ord)} className="btn-action-icon btn-action-view" title="Ver Ficha Técnica">
                            <Eye size={16} />
                          </button>
                          {isPending && (
                            <button onClick={() => handleOpenEditOrder(ord)} className="btn-action-icon btn-action-edit" title="Editar Pedido">
                              <Pencil size={15} />
                            </button>
                          )}
                          {ord.status === 'cancelado' ? (
                            <button
                              onClick={() => handleOpenStatusModal(ord)}
                              className="btn-action-icon btn-action-activate"
                              title="Reactivar orden"
                            >
                              <RotateCcw size={15} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleOpenStatusModal(ord)}
                              className="btn-action-icon btn-action-advance"
                              title={NEXT_STATUS[ord.status] ? `Cambiar estado (próximo: ${statusLabel(NEXT_STATUS[ord.status])})` : 'Cambiar estado (volver a un estado anterior)'}
                            >
                              <FastForward size={16} />
                            </button>
                          )}
                          {!isTerminal && (
                            <button onClick={() => handleOpenCancelModal(ord)} className="btn-action-icon btn-action-cancel" title="Cancelar Orden">
                              <Ban size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          {!loading && <Pagination {...paginationProps} itemLabel="pedidos" />}
        </div>

        {/* MODAL 1: ALTA / EDICIÓN DE PEDIDO MAESTRO-DETALLE (HU20) */}
        {showOrderModal && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: '780px' }}>
              <div className="modal-header">
                <h3 className="modal-title">
                  {isEditingOrder ? `Modificar Orden ${orderForm.order_number}` : 'Nueva Orden de Trabajo'}
                </h3>
                <button onClick={() => setShowOrderModal(false)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSubmitOrder} noValidate>
                <div className="modal-body">
                  <AlertMessage type="error">{orderFormError}</AlertMessage>
                  <AlertMessage type="success" onClose={() => setOrderFormNotice('')}>{orderFormNotice}</AlertMessage>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '14px' }}>
                    <div className="form-group">
                      <div className="form-label-row">
                        <label>Cliente (*) :</label>
                        <button
                          type="button"
                          onClick={() => { setQuickClientError(''); setShowQuickClientModal(true); }}
                          className="btn-link"
                        >
                          <UserPlus size={14} /> + Nuevo Cliente
                        </button>
                      </div>
                      <select
                        className="form-control"
                        value={orderForm.id_customer}
                        onChange={(e) => setOrderForm({ ...orderForm, id_customer: e.target.value })}
                      >
                        <option value="">-- Seleccione un cliente registrado --</option>
                        {customers.map(c => (
                          <option key={c.id_customer} value={c.id_customer}>
                            {c.name} {c.last_name} ({c.phone || c.email || 'Sin contacto'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Fecha Estimada de Entrega (*) :</label>
                      <input
                        type="date"
                        className="form-control"
                        value={orderForm.delivery_date}
                        onChange={(e) => setOrderForm({ ...orderForm, delivery_date: e.target.value })}
                      />
                      {isPastDeliveryDate && (
                        <span className="form-hint" style={{ color: '#fbbf24' }}>La fecha es anterior a hoy.</span>
                      )}
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Observaciones generales del trabajo :</label>
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder="Ej: Cartelería y papelería corporativa para inauguración de sucursal..."
                      value={orderForm.observaciones}
                      onChange={(e) => setOrderForm({ ...orderForm, observaciones: e.target.value })}
                    />
                  </div>

                  <div className="form-label-row">
                    <h4 className="section-title" style={{ color: '#c4b5fd', marginBottom: 0 }}>Detalle de Productos Solicitados</h4>
                    <button type="button" onClick={handleAddItemRow} className="action-btn action-btn-reload">
                      <Plus size={14} /> Agregar Producto
                    </button>
                  </div>

                  <div className="mini-table-wrap">
                    <table className="mini-table" style={{ minWidth: '640px' }}>
                      <thead>
                        <tr>
                          <th>PRODUCTO</th>
                          <th className="col-right" style={{ width: '100px' }}>CANTIDAD</th>
                          <th style={{ width: '80px' }}>UNIDAD</th>
                          <th className="col-right" style={{ width: '130px' }}>PRECIO UNIT. HISTÓRICO</th>
                          <th className="col-right" style={{ width: '130px' }}>SUBTOTAL</th>
                          <th style={{ width: '60px', textAlign: 'center' }}>ACCIÓN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orderForm.items.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="table-empty" style={{ padding: '20px' }}>
                              No se han agregado productos. Haga clic en "+ Agregar Producto".
                            </td>
                          </tr>
                        ) : (
                          orderForm.items.map((it, idx) => (
                            <tr key={idx}>
                              <td>
                                <select
                                  className="form-control"
                                  style={{ padding: '6px 10px', fontSize: '13px', width: '100%', minWidth: '200px' }}
                                  value={it.id_product}
                                  onChange={(e) => handleProductChange(idx, e.target.value)}
                                >
                                  {!productsCatalog.some(p => p.id_product === it.id_product) && (
                                    <option value={it.id_product}>{it.name} (inactivo)</option>
                                  )}
                                  {productsCatalog.map(p => (
                                    <option
                                      key={p.id_product}
                                      value={p.id_product}
                                      disabled={p.id_product !== it.id_product && orderForm.items.some(other => other.id_product === p.id_product)}
                                    >
                                      {p.name} ({formatMoney(p.price)})
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="col-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  className="form-control"
                                  style={{ padding: '6px 10px', textAlign: 'right', fontSize: '13px', width: '100%' }}
                                  value={it.quantity}
                                  onChange={(e) => handleQuantityChange(idx, e.target.value)}
                                />
                              </td>
                              <td style={{ color: '#94a3b8' }}>{it.unit_of_measurement}</td>
                              <td className="col-right" style={{ color: '#ffffff' }}>{formatMoney(it.unit_price)}</td>
                              <td className="col-right" style={{ fontWeight: 600, color: '#a5b4fc' }}>{formatMoney(it.subtotal)}</td>
                              <td style={{ textAlign: 'center' }}>
                                <button type="button" onClick={() => handleRemoveItemRow(idx)} className="btn-action-icon btn-action-cancel" title="Quitar producto">
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="total-box">
                    <span className="total-box-label">Total Presupuestado:</span>
                    <div className="total-box-value">{formatMoney(totalBudgeted)}</div>
                  </div>
                </div>

                <div className="modal-footer">
                  <button type="button" onClick={() => setShowOrderModal(false)} className="btn-secondary">Cancelar</button>
                  <button type="submit" className="btn-primary" disabled={submittingOrder}>
                    <Save size={16} />
                    {submittingOrder ? 'Guardando...' : (isEditingOrder ? 'Guardar Cambios' : 'Guardar Pedido')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: FICHA TÉCNICA DE ORDEN (HU21) */}
        {showDetailModal && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: '750px' }}>
              <div className="modal-header">
                <div>
                  <h3 className="modal-title">Ficha Técnica: {detailOrder ? detailOrder.order_number : 'Cargando...'}</h3>
                  {detailOrder && <div style={{ marginTop: '4px' }}><StatusBadge status={detailOrder.status} /></div>}
                </div>
                <button onClick={() => setShowDetailModal(false)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>

              <div className="modal-body">
                <AlertMessage type="error">{detailError}</AlertMessage>
                {loadingDetail || !detailOrder ? (
                  <p style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>Cargando ficha técnica...</p>
                ) : (
                  <>
                    <div className="detail-card">
                      <div className="detail-grid">
                        <div>
                          <div className="detail-label">Cliente:</div>
                          <div className="detail-value">{detailOrder.customer_name} {detailOrder.customer_last_name}</div>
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
                          <strong>Motivo de cancelación:</strong> {detailOrder.cancellation_reason}
                        </AlertMessage>
                      )}
                    </div>

                    <div>
                      <div className="section-title">Trazabilidad y Línea de Tiempo de Taller:</div>
                      <div className="history-list">
                        {detailOrder.history?.length > 0 ? (
                          detailOrder.history.map((h) => (
                            <div key={h.id_history} className="history-row">
                              <div className="history-status" style={{ color: STATUS_COLORS[h.new_status] || '#c084fc' }}>
                                {statusLabel(h.new_status)}
                              </div>
                              <div className="history-notes">{h.notes}</div>
                              <div className="history-meta">
                                {formatDateTime(h.created_at)}
                                {h.author_name && <div>{h.author_name}</div>}
                              </div>
                            </div>
                          ))
                        ) : (
                          <span style={{ fontSize: '13px', color: '#64748b' }}>Sin eventos adicionales registrados.</span>
                        )}
                      </div>
                    </div>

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
                            {detailOrder.items?.map((it, idx) => (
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
                  </>
                )}
              </div>

              <div className="modal-footer modal-footer-split">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(detailOrder.id_order, detailOrder.order_number)}
                  className="btn-primary"
                  disabled={downloadingPdf || !detailOrder}
                  style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
                >
                  <FileText size={16} />
                  {downloadingPdf ? 'Generando PDF...' : 'Descargar Comprobante PDF'}
                </button>
                <button type="button" onClick={() => setShowDetailModal(false)} className="btn-secondary">Cerrar Vista</button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: TRANSICIÓN DE ESTADOS DE TALLER (HU22) */}
        {statusTargetOrder && (() => {
          const currentStatus = statusTargetOrder.status;
          const next = NEXT_STATUS[currentStatus];
          const isCancelled = currentStatus === 'cancelado';
          const canCancel = currentStatus !== 'entregado' && !isCancelled;
          const currentIndex = STATUS_FLOW.indexOf(currentStatus);
          const NextIcon = next ? STATUS_ICONS[next] : null;
          const notesLength = statusNotes.trim().length;
          const isRevert = statusAction === 'revert';
          const shortReason = (isRevert || statusAction === 'cancel') && notesLength < RECOMMENDED_REASON_LENGTH;
          const confirmDisabled = advancingStatus || (isRevert && !revertTarget);

          const wasConsumed = STOCK_CONSUMED_STATUSES.includes(currentStatus);
          const willConsume = STOCK_CONSUMED_STATUSES.includes(revertTarget);
          let revertNote = `La orden pasa a ${statusLabel(revertTarget)}. El stock no se modifica.`;
          if (wasConsumed && !willConsume) {
            revertNote = `La orden pasa a ${statusLabel(revertTarget)} y se reintegra al stock lo que se descontó al pasar a Producción. Al volver a avanzar se descontará de nuevo.`;
          } else if (!wasConsumed && willConsume) {
            revertNote = `La orden se reactiva en ${statusLabel(revertTarget)} y se vuelve a descontar del stock lo requerido.`;
          } else if (isCancelled) {
            revertNote = `La orden se reactiva en ${statusLabel(revertTarget)}. El stock no se modifica.`;
          }
          if (revertTarget === 'pendiente') revertNote += ' Podrá editarse nuevamente.';

          return (
            <div className="modal-overlay">
              <div className="modal-content" style={{ maxWidth: '600px' }}>
                <div className="modal-header">
                  <h3 className="modal-title">Actualizar Estado: {statusTargetOrder.order_number}</h3>
                  <button onClick={() => setStatusTargetOrder(null)} className="close-btn" title="Cerrar">
                    <X size={20} />
                  </button>
                </div>
                <div className="modal-body">
                  <AlertMessage type="error">{statusError}</AlertMessage>
                  {isCancelled && (
                    <AlertMessage type="info">
                      Esta orden está CANCELADA. Podés reactivarla en el estado que tenía al cancelarse o en uno anterior.
                    </AlertMessage>
                  )}

                  <div className="stepper-timeline">
                    {STATUS_FLOW.map((st, i) => {
                      const isPast = i < currentIndex;
                      const isCurrent = i === currentIndex;
                      const isNext = i === currentIndex + 1;
                      // Si la orden retrocedió, se toma la última vez que alcanzó cada paso
                      const reachedAt = [...statusHistory].reverse().find(h => h.new_status === st)?.created_at;
                      const caption = isCurrent ? 'Paso Actual' : isNext ? 'Próximo Paso' : isPast && reachedAt ? formatStepDate(reachedAt) : '';
                      return (
                        <div key={st} className={`stepper-step ${isPast ? 'completed' : isCurrent ? 'active' : ''}`}>
                          <div className="step-circle">{isPast ? <CheckCircle2 size={18} /> : i + 1}</div>
                          <span className="step-label" style={{ color: isCurrent ? '#c084fc' : isNext ? '#60a5fa' : '#94a3b8' }}>
                            {statusLabel(st)}
                          </span>
                          <span className="step-caption">{caption}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="status-options">
                    <label style={{ fontSize: '13px', fontWeight: 600, color: '#cbd5e1' }}>Seleccione el nuevo estado:</label>

                    {next && (
                      <label className="status-option">
                        <input type="radio" name="status-action" checked={statusAction === 'advance'} onChange={() => setStatusAction('advance')} />
                        <span>Avanzar orden a:</span>
                        <span className="status-option-pill" style={statusPillStyle(next)}>
                          {NextIcon ? <NextIcon size={14} /> : <ArrowRight size={14} />} {statusLabel(next)}
                        </span>
                      </label>
                    )}

                    {revertTargets.length > 0 && (
                      <label className="status-option">
                        <input type="radio" name="status-action" checked={isRevert} onChange={() => setStatusAction('revert')} />
                        <span>{isCancelled ? 'Reactivar orden en:' : 'Volver orden a:'}</span>
                        <span className="status-option-pill" style={statusPillStyle(revertTarget || 'pendiente')}>
                          {isCancelled ? <RotateCcw size={14} /> : <ArrowLeft size={14} />}
                          {revertTargets.length > 1 ? (
                            <select
                              value={revertTarget}
                              onChange={(e) => { setRevertTarget(e.target.value); setStatusAction('revert'); }}
                              style={{ background: 'transparent', border: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer' }}
                            >
                              {[...revertTargets].reverse().map(st => (
                                <option key={st} value={st} style={{ color: '#0f172a' }}>{statusLabel(st)}</option>
                              ))}
                            </select>
                          ) : statusLabel(revertTarget)}
                        </span>
                      </label>
                    )}

                    {canCancel && (
                      <label className="status-option">
                        <input type="radio" name="status-action" checked={statusAction === 'cancel'} onChange={() => setStatusAction('cancel')} />
                        <span>Cancelar orden de trabajo</span>
                        <span className="status-option-pill" style={statusPillStyle('cancelado')}>
                          <Ban size={14} /> CANCELAR
                        </span>
                      </label>
                    )}

                    {statusAction === 'advance' && next === 'en_produccion' && (
                      <div className="status-option-note">
                        <AlertMessage type="info">
                          Al avanzar a Producción, el sistema verificará y descontará automáticamente del inventario las cantidades requeridas de cada producto.
                        </AlertMessage>
                      </div>
                    )}

                    {isRevert && revertTarget && (
                      <div className="status-option-note">
                        <AlertMessage type="warning">{revertNote}</AlertMessage>
                      </div>
                    )}

                    {statusAction === 'cancel' && (
                      <div className="status-option-note">
                        <AlertMessage type="error">
                          Al confirmar se abrirá la confirmación de cancelación. Las observaciones que escriba abajo se usarán como motivo.
                        </AlertMessage>
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label>
                      {isRevert
                        ? `Motivo ${isCancelled ? 'de la reactivación' : 'del retroceso'} (recomendado):`
                        : `Observaciones de la etapa${statusAction === 'cancel' ? '' : ' (Opcional)'}:`}
                    </label>
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder={isRevert
                        ? 'Ej: El cliente pidió cambiar el logo después de aprobar la prueba de color...'
                        : statusAction === 'cancel'
                          ? 'Ej: Cliente canceló el evento y solicitó anular el trabajo...'
                          : 'Ej: Diseño aprobado por el cliente por correo electrónico...'}
                      value={statusNotes}
                      onChange={(e) => setStatusNotes(e.target.value)}
                    />
                    {isRevert && shortReason && (
                      <span className="form-hint" style={{ color: '#fbbf24' }}>
                        {notesLength === 0 ? 'No indicaste un motivo.' : 'El motivo es muy corto.'} Podés confirmar igual; quedará registrado así en el historial.
                      </span>
                    )}
                  </div>
                </div>

                <div className="modal-footer">
                  <button type="button" onClick={() => setStatusTargetOrder(null)} className="btn-secondary">Cancelar</button>
                  <button type="button" onClick={handleConfirmStatusChange} className="btn-primary" disabled={confirmDisabled}>
                    {advancingStatus ? 'Guardando...' : 'Confirmar Cambio'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL 4: ALERTA DE STOCK INSUFICIENTE (HU23) */}
        {missingStockData && (
          <div className="modal-overlay">
            <div className="modal-content modal-danger" style={{ maxWidth: '600px' }}>
              <div className="modal-header">
                <h3 className="modal-title modal-title-icon">
                  <AlertTriangle size={22} /> ADVERTENCIA: STOCK DE PRODUCTO INSUFICIENTE
                </h3>
                <button onClick={() => setMissingStockData(null)} className="close-btn" title="Cerrar" disabled={forcingStock}>
                  <X size={20} />
                </button>
              </div>

              <div className="modal-body">
                <p>
                  La orden <strong>{missingStockData.order?.order_number}</strong> no tiene stock suficiente para pasar a <strong>[ EN PRODUCCIÓN ]</strong>:
                </p>

                <div className="stock-alert-box">
                  <table className="missing-table">
                    <thead>
                      <tr>
                        <th>PRODUCTO</th>
                        <th style={{ textAlign: 'right' }}>STOCK ACTUAL</th>
                        <th style={{ textAlign: 'right' }}>REQUERIDO</th>
                        <th style={{ textAlign: 'right' }}>DIFERENCIA FALTANTE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {missingStockData.items.map((m) => {
                        const unit = m.unit ? ` ${m.unit}` : '';
                        return (
                          <tr key={m.id_product}>
                            <td style={{ fontWeight: 600, color: '#ffffff' }}>{m.name}</td>
                            <td style={{ textAlign: 'right' }}>{formatQty(m.current_stock)}{unit}</td>
                            <td style={{ textAlign: 'right' }}>{formatQty(m.required)}{unit}</td>
                            <td style={{ textAlign: 'right' }}>
                              {m.missing > 0 ? (
                                <span className="missing-bad" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                                  <AlertTriangle size={13} /> Faltan {formatQty(m.missing)}{unit}
                                </span>
                              ) : (
                                <span className="missing-ok" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <CheckCircle2 size={13} /> OK
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <AlertMessage type="warning">
                  Si avanzás igual, se descuenta todo lo requerido y el stock de los productos faltantes queda en negativo hasta que se registre la carga. Queda anotado en el historial de la orden y en el de stock.
                </AlertMessage>
                <p className="form-hint" style={{ fontSize: '13px' }}>
                  {isAdmin
                    ? 'También podés registrar primero la carga de stock en el módulo de Productos.'
                    : 'Avisale a un administrador para que registre la carga de stock en el módulo de Productos.'}
                </p>
              </div>

              <div className="modal-footer modal-footer-split">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => { setMissingStockData(null); navigate('/productos'); }}
                    className="btn-secondary"
                    disabled={forcingStock}
                  >
                    Ir a Productos
                  </button>
                ) : <span />}
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="button" onClick={() => setMissingStockData(null)} className="btn-secondary" disabled={forcingStock}>
                    Cancelar
                  </button>
                  <button type="button" onClick={handleForceStockAdvance} className="btn-primary btn-danger" disabled={forcingStock}>
                    {forcingStock ? 'Guardando...' : 'Avanzar igual'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 5: CANCELACIÓN DE PEDIDO Y REINTEGRO DE STOCK (HU24) */}
        {cancelTargetOrder && (
          <div className="modal-overlay">
            <div className="modal-content modal-danger" style={{ maxWidth: '520px' }}>
              <div className="modal-header">
                <h3 className="modal-title">Confirmar Cancelación de Pedido: {cancelTargetOrder.order_number}</h3>
                <button onClick={() => setCancelTargetOrder(null)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>

              <div className="modal-body">
                <AlertMessage type="error">{cancelError}</AlertMessage>

                {(cancelTargetOrder.status === 'en_produccion' || cancelTargetOrder.status === 'completado') && (
                  <AlertMessage type="warning">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span><strong>ATENCIÓN:</strong> Esta orden se encuentra actualmente</span>
                      <StatusBadge status={cancelTargetOrder.status} />
                    </div>
                    <div>Al cancelar este pedido se reintegrarán automáticamente al stock los siguientes productos:</div>
                    {cancelRefundItems.length > 0 ? (
                      <ul style={{ margin: '6px 0 0', paddingLeft: '20px' }}>
                        {cancelRefundItems.map((it) => (
                          <li key={it.id_order_product}>
                            {formatQty(it.quantity)} {it.unit_of_measurement} de {it.product_name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div style={{ color: '#94a3b8' }}>Cargando productos a reintegrar...</div>
                    )}
                  </AlertMessage>
                )}

                <div className="form-group">
                  <label>Motivo de Cancelación (recomendado) :</label>
                  <textarea
                    rows="3"
                    className="form-control"
                    placeholder="Ingrese un motivo detallado (ej: Cliente canceló el evento y solicitó anular el trabajo)..."
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    autoFocus
                  />
                  {cancelReason.trim().length < RECOMMENDED_REASON_LENGTH && (
                    <span className="form-hint" style={{ color: '#fbbf24' }}>
                      {cancelReason.trim().length === 0 ? 'No indicaste un motivo.' : 'El motivo es muy corto.'} Podés cancelar igual; quedará registrado así en el historial.
                    </span>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setCancelTargetOrder(null)} className="btn-secondary">Volver Atrás</button>
                <button
                  type="button"
                  onClick={handleConfirmCancelOrder}
                  className="btn-primary btn-danger"
                  disabled={cancellingOrder}
                >
                  {cancellingOrder ? 'Cancelando...' : 'Confirmar Cancelación'}
                </button>
              </div>
            </div>
          </div>
        )}

        {showOrderModal && pastDateWarning && (
          <ConfirmModal
            title="Fecha de entrega anterior a hoy"
            confirmLabel="Guardar igual"
            cancelLabel="Revisar fecha"
            loading={submittingOrder}
            onConfirm={() => saveOrder(true)}
            onCancel={() => setPastDateWarning('')}
          >
            {pastDateWarning}
          </ConfirmModal>
        )}

        {/* MODAL 6: ALTA RÁPIDA DE CLIENTES */}
        {showQuickClientModal && (
          <div className="modal-overlay" style={{ zIndex: 1100 }}>
            <div className="modal-content modal-sm">
              <div className="modal-header">
                <h3 className="modal-title">Alta Rápida de Cliente</h3>
                <button onClick={() => setShowQuickClientModal(false)} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSaveQuickClient} noValidate>
                <div className="modal-body">
                  <AlertMessage type="error">{quickClientError}</AlertMessage>
                  <div className="form-group">
                    <label>Nombre / Razón Social *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ej: Estudio Creativo"
                      value={quickClientForm.name}
                      onChange={(e) => setQuickClientForm({ ...quickClientForm, name: e.target.value })}
                      autoFocus
                    />
                  </div>
                  <div className="form-group">
                    <label>Teléfono de Contacto *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ej: +54 9 351 456-7890"
                      value={quickClientForm.phone}
                      onChange={(e) => setQuickClientForm({ ...quickClientForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Correo Electrónico (opcional)</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="Ej: contacto@estudiocreativo.com"
                      value={quickClientForm.email}
                      onChange={(e) => setQuickClientForm({ ...quickClientForm, email: e.target.value })}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" onClick={() => setShowQuickClientModal(false)} className="btn-secondary">Cancelar</button>
                  <button type="submit" className="btn-primary" disabled={savingQuickClient}>
                    {savingQuickClient ? 'Guardando...' : 'Registrar Cliente'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Pedidos;
