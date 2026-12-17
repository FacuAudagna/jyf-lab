import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, Eye, Pencil, FastForward, Ban, Trash2,
  FileText, AlertTriangle, CheckCircle2, Palette, Cog, Truck, Clock,
  RotateCcw, X, UserPlus, ArrowRight, ArrowLeft, Save, PackageOpen, ClipboardCheck, Layers
} from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import ConfirmModal from '../components/ConfirmModal';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import OrderDetailModal from '../components/OrderDetailModal';
import OrderSuppliesModal from '../components/OrderSuppliesModal';
import CustomerFormModal from '../components/CustomerFormModal';
import StockDistribution from '../components/StockDistribution';
import DateInput from '../components/DateInput';
import { validateDistribution } from '../utils/distribution';
import usePagination from '../hooks/usePagination';
import useFlash from '../hooks/useFlash';
import { useAuth } from '../context/AuthContext';
import {
  formatMoney, formatQty, formatDate, formatStepDate, toInputDate, daysFromToday
} from '../utils/format';
import {
  STATUS_FLOW, NEXT_STATUS, STATUS_COLORS, statusLabel
} from '../utils/orderStatus';
import { newRequestId, toCents, parseQtyField } from '../utils/stockLabels';
import './Pedidos.css';

const PAGE_SIZE = 5;
// Por debajo de este largo el motivo se considera insuficiente y se advierte (no se bloquea)
const RECOMMENDED_REASON_LENGTH = 10;
const IN_PROGRESS_STATUSES = ['pendiente', 'en_diseno', 'en_produccion'];
const STOCK_CONSUMED_STATUSES = ['en_produccion', 'completado', 'entregado'];
const NON_ACTIVE_STATUSES = ['pendiente', 'en_diseno', 'cancelado'];
const STATUS_ICONS = { pendiente: Clock, en_diseno: Palette, en_produccion: Cog, completado: CheckCircle2, entregado: Truck };

const EXIT_FIELDS = [
  { key: 'return_qty', label: 'Devueltas al stock' },
  { key: 'conserve_qty', label: 'Conservadas p/ orden' },
  { key: 'discard_qty', label: 'No utilizables' }
];
const REACTIVATION_FIELDS = [
  { key: 'reuse_qty', label: 'Útiles para retomar' },
  { key: 'return_qty', label: 'Devueltas al stock' },
  { key: 'discard_qty', label: 'No utilizables' }
];
const RELEASE_FIELDS = [
  { key: 'return_qty', label: 'Devolver al stock' },
  { key: 'discard_qty', label: 'Descartar' }
];

const statusPillStyle = (status) => ({
  background: `${STATUS_COLORS[status]}22`,
  color: STATUS_COLORS[status],
  border: `1px solid ${STATUS_COLORS[status]}55`
});

// Alta Rápida de Cliente reutiliza CustomerFormModal (HU12 / HT-01)

// ── Carga de productos del pedido ──
// Mismo contrato que el servidor (domain/qty.js): mayor a cero, hasta dos decimales, NUMERIC(10,2)
const MAX_QTY_CENTS = 9999999999;
const checkQty = (text) => {
  if (String(text ?? '').trim().startsWith('-')) return { error: 'La cantidad no puede ser negativa.' };
  const cents = parseQtyField(text);
  if (cents === null) return { error: 'Indicá la cantidad.' };
  if (Number.isNaN(cents)) return { error: 'La cantidad debe ser un número con hasta dos decimales.' };
  if (cents === 0) return { error: 'La cantidad debe ser mayor a cero.' };
  if (cents > MAX_QTY_CENTS) return { error: 'La cantidad supera el máximo admitido.' };
  return { cents };
};
// Centésimos a texto decimal para la API ("2.50")
const centsText = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
// Subtotal con el mismo redondeo que aplica el servidor al guardar
const lineSubtotal = (cents, unitPrice) => (cents ? Math.round((cents * Math.round(unitPrice * 100)) / 100) / 100 : 0);
// Un renglón cargado de la base mantiene su subtotal histórico mientras no cambie su cantidad
const itemSubtotal = (item) => {
  if (item.loaded && item.quantity === item.loaded.quantity) return item.loaded.subtotal;
  return lineSubtotal(checkQty(item.quantity).cents, item.unit_price);
};
const normalizeText = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const lineQtyId = (index) => `order-line-qty-${index}`;

// Renglones de la orden con su objetivo (centésimos) para un formulario de distribución
const linesFor = (items, field) => (items || [])
  .filter(it => Number(it[field]) > 0)
  .map(it => ({
    id_order_product: it.id_order_product,
    name: it.product_name,
    unit: it.unit_of_measurement || 'unid.',
    quantity: toCents(it.quantity),
    target: toCents(it[field])
  }));

const fieldErrorsMap = (data) => Object.fromEntries((data?.field_errors || []).map(e => [e.id_order_product, e.message]));

const itemsText = (list = []) => list.map(it => `${formatQty(it.quantity)} ${it.unit} de ${it.name}`).join(', ');

// Resumen de una operación con efecto en inventario para el mensaje final
const describeStockResult = (data) => {
  const parts = [];
  if (data.reused_items?.length) parts.push(`Reutiliza conservadas: ${data.reused_items.map(it => `${formatQty(it.reused)} ${it.unit} de ${it.name}`).join(', ')}.`);
  if (data.refunded_items?.length) parts.push(`Devuelto al stock: ${itemsText(data.refunded_items)}.`);
  if (data.conserved_items?.length) parts.push(`Conservado para la orden: ${itemsText(data.conserved_items)}.`);
  if (data.discarded_items?.length) parts.push(`No utilizable: ${itemsText(data.discarded_items)}.`);
  if (data.released_items?.length) parts.push(`Faltante liberado (sin unidades físicas): ${itemsText(data.released_items)}.`);
  if (data.covered_orders?.length) parts.push(`Cubrió faltantes de ${data.covered_orders.map(c => c.order_number).join(', ')}.`);
  if (data.short_items?.length) parts.push(`Quedó faltante en ${data.short_items.map(it => `${it.name} (${formatQty(it.missing)} ${it.unit})`).join(', ')}: la entrega quedará bloqueada hasta regularizarlo.`);
  return parts.join(' ');
};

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

  // Búsqueda de cliente: la lista aparece solo al escribir y el cliente se elige explícitamente
  const [customerSearch, setCustomerSearch] = useState('');
  const customerSearchRef = useRef(null);
  const changeCustomerRef = useRef(null);

  // Selección previa a incorporar un producto: borrador separado de orderForm.items
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [draftQty, setDraftQty] = useState('1');
  const [pickerNotice, setPickerNotice] = useState('');
  const [pendingSelectionWarning, setPendingSelectionWarning] = useState(false);
  const productSearchRef = useRef(null);
  const draftQtyRef = useRef(null);
  const selectionRef = useRef(null);

  // Ficha Técnica (HU21)
  const [detailOrderId, setDetailOrderId] = useState(null);

  // Transición de Estados (HU22) con tratamiento de inventario
  const [statusTargetOrder, setStatusTargetOrder] = useState(null);
  const [statusDetail, setStatusDetail] = useState(null);
  const [statusNotes, setStatusNotes] = useState('');
  const [statusAction, setStatusAction] = useState('advance');
  const [revertTarget, setRevertTarget] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusBlockers, setStatusBlockers] = useState([]);
  const [advancingStatus, setAdvancingStatus] = useState(false);
  const [statusRequestId, setStatusRequestId] = useState('');
  const [treatmentValues, setTreatmentValues] = useState({});
  const [treatmentErrors, setTreatmentErrors] = useState({});
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [workshopConfirmed, setWorkshopConfirmed] = useState(false);

  // Advertencia de Stock Insuficiente (HU23): { order, items, retry } donde retry reenvía con confirmación
  const [missingStockData, setMissingStockData] = useState(null);
  const [forcingStock, setForcingStock] = useState(false);

  // Cancelación de Pedido (HU24) con tratamiento por renglón
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelDetail, setCancelDetail] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [cancelValues, setCancelValues] = useState({});
  const [cancelErrors, setCancelErrors] = useState({});
  const [cancelServerErrors, setCancelServerErrors] = useState({});
  const [cancelRequestId, setCancelRequestId] = useState('');
  const [cancelWorkshopConfirmed, setCancelWorkshopConfirmed] = useState(false);

  // Liberación de unidades conservadas y conciliación de datos anteriores
  const [releaseTarget, setReleaseTarget] = useState(null);
  const [releaseValues, setReleaseValues] = useState({});
  const [releaseErrors, setReleaseErrors] = useState({});
  const [releaseError, setReleaseError] = useState('');
  const [releaseReason, setReleaseReason] = useState('');
  const [reconcileTarget, setReconcileTarget] = useState(null);
  const [reconcileValues, setReconcileValues] = useState({});
  const [reconcileErrors, setReconcileErrors] = useState({});
  const [reconcileError, setReconcileError] = useState('');
  const [reconcileNotes, setReconcileNotes] = useState('');
  const [savingSecondary, setSavingSecondary] = useState(false);

  // Consumo explícito de insumos por orden en producción (HU15 B1, solo Admin)
  const [suppliesTargetOrder, setSuppliesTargetOrder] = useState(null);

  // Alta Rápida de Cliente (modal compartido con Clientes)
  const [showQuickClientModal, setShowQuickClientModal] = useState(false);

  // Al tipear se disparan varias consultas: solo se aplica la respuesta de la más reciente
  const ordersRequest = useRef(0);
  const fetchOrders = useCallback(async () => {
    const seq = ++ordersRequest.current;
    setLoading(true);
    try {
      const res = await axios.get('/api/orders', {
        params: { search, status: statusFilter, date_type: dateType, from: fromDate, to: toDate }
      });
      if (seq !== ordersRequest.current) return;
      setOrders(res.data);
      setPage(1);
    } catch (err) {
      if (seq !== ordersRequest.current) return;
      console.error(err);
      showFlash('error', err.response?.data?.error || 'Error al consultar las órdenes de trabajo.');
    } finally {
      if (seq === ordersRequest.current) setLoading(false);
    }
  }, [search, statusFilter, dateType, fromDate, toDate, setPage, showFlash]);

  const fetchAuxData = async () => {
    try {
      const [custRes, prodRes] = await Promise.all([
        axios.get('/api/customers', { params: { is_active: 'true' } }),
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
  // Ningún borrador de búsqueda o selección pasa de una orden a otra
  const resetProductPicker = () => {
    setCustomerSearch('');
    setProductSearch('');
    setSelectedProductId(null);
    setDraftQty('1');
    setPickerNotice('');
    setPendingSelectionWarning(false);
  };

  const closeOrderModal = () => {
    setShowOrderModal(false);
    resetProductPicker();
  };

  // El alta empieza sin productos: cada renglón se incorpora solo por elección explícita
  const handleOpenCreateOrder = () => {
    setIsEditingOrder(false);
    const suggested = new Date();
    suggested.setDate(suggested.getDate() + 3);

    setOrderForm({
      id_order: '',
      order_number: '',
      id_customer: '',
      delivery_date: toInputDate(suggested),
      observaciones: '',
      items: [],
      frozenPrices: {},
      conserved: {}
    });
    setOrderFormError('');
    setOrderFormNotice('');
    resetProductPicker();
    setShowOrderModal(true);
  };

  const handleOpenEditOrder = async (order) => {
    if (order.status !== 'pendiente') return;
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      const data = res.data;
      const formattedItems = data.items.map(it => {
        const quantity = String(parseFloat(it.quantity));
        return {
          key: `line-${it.id_order_product}`,
          id_product: it.id_product,
          name: it.product_name,
          unit_of_measurement: it.unit_of_measurement || 'unid.',
          unit_price: parseFloat(it.unit_price_applied),
          quantity,
          loaded: { quantity, subtotal: parseFloat(it.subtotal) }
        };
      });

      setIsEditingOrder(true);
      setOrderForm({
        id_order: data.id_order,
        order_number: data.order_number,
        row_version: data.row_version,
        id_customer: data.id_customer,
        inactiveCustomer: data.customer_is_active === false ? {
          id_customer: data.id_customer,
          name: data.customer_name,
          last_name: data.customer_last_name,
          phone: data.customer_phone,
          email: data.customer_email,
          is_active: false
        } : null,
        delivery_date: data.delivery_date ? toInputDate(data.delivery_date) : '',
        original_delivery_date: data.delivery_date ? toInputDate(data.delivery_date) : '',
        observaciones: data.observaciones || '',
        items: formattedItems,
        frozenPrices: Object.fromEntries(formattedItems.map(it => [it.id_product, it.unit_price])),
        conserved: Object.fromEntries(data.items.filter(it => Number(it.conserved_qty) > 0).map(it => [it.id_product, Number(it.conserved_qty)]))
      });
      setOrderFormError('');
      setOrderFormNotice('');
      resetProductPicker();
      setShowOrderModal(true);
    } catch (err) {
      console.error(err);
      showFlash('error', err.response?.data?.error || 'Error al cargar los datos del pedido para edición.');
    }
  };

  const selectedCustomer = orderForm.id_customer
    ? (customers.find(c => String(c.id_customer) === String(orderForm.id_customer))
      || (orderForm.inactiveCustomer && String(orderForm.inactiveCustomer.id_customer) === String(orderForm.id_customer)
        ? orderForm.inactiveCustomer
        : null))
    : null;
  const customerTerm = normalizeText(customerSearch);
  const customerResults = customerTerm
    ? customers.filter(c => normalizeText(`${c.name} ${c.last_name || ''} ${c.phone || ''} ${c.email || ''}`).includes(customerTerm))
    : [];

  const handleChooseCustomer = (customer) => {
    setOrderForm(prev => ({ ...prev, id_customer: customer.id_customer }));
    setCustomerSearch('');
    setOrderFormError('');
    focusLater(() => changeCustomerRef.current);
  };

  // Cambiar de cliente vuelve a la búsqueda: no queda elegido ninguno hasta una nueva elección
  const handleChangeCustomer = () => {
    setOrderForm(prev => ({ ...prev, id_customer: '' }));
    setCustomerSearch('');
    focusLater(() => customerSearchRef.current);
  };

  // Precio que tomaría el producto: el congelado de esta orden si ya lo tenía, si no el vigente
  const priceFor = (product) => orderForm.frozenPrices?.[product.id_product] ?? parseFloat(product.price);

  const selectedProduct = selectedProductId === null
    ? null
    : productsCatalog.find(p => p.id_product === selectedProductId) || null;
  const draftQtyCheck = checkQty(draftQty);
  const draftPrice = selectedProduct ? priceFor(selectedProduct) : 0;
  const draftSubtotal = selectedProduct && !draftQtyCheck.error ? lineSubtotal(draftQtyCheck.cents, draftPrice) : 0;
  const addedProductIds = new Set(orderForm.items.map(it => it.id_product));
  const searchTerm = normalizeText(productSearch);
  // Los resultados aparecen solo mientras hay texto de búsqueda
  const productResults = searchTerm
    ? productsCatalog.filter(p => normalizeText(p.name).includes(searchTerm))
    : [];

  const focusLater = (getElement) => setTimeout(() => getElement()?.focus(), 0);

  const clearSelection = () => {
    setSelectedProductId(null);
    setDraftQty('1');
    setPendingSelectionWarning(false);
  };

  // Cambiar el texto invalida la selección: no queda elegido un producto distinto de lo que se busca
  const handleProductSearchChange = (value) => {
    setProductSearch(value);
    setPickerNotice('');
    if (selectedProductId !== null) clearSelection();
  };

  const handleChooseProduct = (product) => {
    if (addedProductIds.has(product.id_product)) {
      const index = orderForm.items.findIndex(it => it.id_product === product.id_product);
      setPickerNotice(`«${product.name}» ya está en el pedido: modificá su cantidad en el detalle.`);
      focusLater(() => document.getElementById(lineQtyId(index)));
      return;
    }
    setSelectedProductId(product.id_product);
    setDraftQty('1');
    setPendingSelectionWarning(false);
    setPickerNotice('');
    focusLater(() => draftQtyRef.current);
  };

  const handleDiscardSelection = () => {
    clearSelection();
    setPickerNotice('Selección descartada. Los productos del pedido no cambiaron.');
    focusLater(() => productSearchRef.current);
  };

  // Único punto de incorporación de renglones: producto elegido y cantidad válida
  const handleAddSelection = () => {
    if (!selectedProduct) return;
    if (draftQtyCheck.error) {
      draftQtyRef.current?.focus();
      return;
    }
    const product = selectedProduct;
    if (orderForm.items.some(it => it.id_product === product.id_product)) {
      clearSelection();
      setPickerNotice(`«${product.name}» ya está en el pedido: modificá su cantidad en el detalle.`);
      return;
    }
    const unit = product.unit_of_measurement || 'unid.';
    const quantity = String(draftQtyCheck.cents / 100);
    const newItem = {
      key: `new-${product.id_product}`,
      id_product: product.id_product,
      name: product.name,
      unit_of_measurement: unit,
      unit_price: draftPrice,
      quantity
    };
    // El duplicado se vuelve a comprobar contra el estado vigente (doble clic, Enter seguido de clic)
    setOrderForm(prev => (prev.items.some(it => it.id_product === product.id_product)
      ? prev
      : { ...prev, items: [...prev.items, newItem] }));
    clearSelection();
    setProductSearch('');
    setOrderFormError('');
    setPickerNotice(`Agregado al pedido: ${formatQty(quantity)} ${unit} de ${product.name} (${formatMoney(draftSubtotal)}).`);
    focusLater(() => productSearchRef.current);
  };

  // Enter dentro de la carga de productos nunca envía el formulario
  const preventEnterSubmit = (e) => {
    if (e.key === 'Enter') e.preventDefault();
  };

  const handleRemoveItemRow = (index) => {
    const removed = orderForm.items[index];
    setOrderForm(prev => ({ ...prev, items: prev.items.filter((_, idx) => idx !== index) }));
    if (removed) setPickerNotice(`Se quitó «${removed.name}» del pedido.`);
  };

  // La cantidad se guarda como texto: se valida antes de agregar o guardar, sin corregirla al tipear
  const handleQuantityChange = (index, value) => {
    setOrderForm(prev => ({
      ...prev,
      items: prev.items.map((item, idx) => idx !== index ? item : { ...item, quantity: value })
    }));
  };

  const lineQtyError = (item) => {
    const check = checkQty(item.quantity);
    if (check.error) return check.error;
    const conserved = orderForm.conserved?.[item.id_product];
    if (conserved && check.cents < Math.round(conserved * 100)) {
      return `No puede ser menor que las ${formatQty(conserved)} ${item.unit_of_measurement} conservadas.`;
    }
    return '';
  };

  const totalBudgeted = orderForm.items.reduce((acc, it) => acc + itemSubtotal(it), 0);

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
        items: orderForm.items.map(it => ({ id_product: it.id_product, quantity: centsText(checkQty(it.quantity).cents) })),
        confirm_past_date: confirmPastDate,
        expected_version: isEditingOrder ? orderForm.row_version : undefined
      };
      const res = isEditingOrder
        ? await axios.put(`/api/orders/${orderForm.id_order}`, payload)
        : await axios.post('/api/orders', payload);
      setPastDateWarning('');
      showFlash('success', res.data.message || 'Orden guardada correctamente.');
      closeOrderModal();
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
    // Una selección sin agregar no se incorpora ni se descarta en silencio: se resuelve antes de guardar
    if (selectedProduct) {
      setOrderFormError('');
      setPendingSelectionWarning(true);
      focusLater(() => selectionRef.current);
      return;
    }
    if (!orderForm.id_customer) {
      setOrderFormError('Buscá y elegí un cliente, o registralo con "+ Nuevo Cliente".');
      focusLater(() => customerSearchRef.current);
      return;
    }
    if (!orderForm.delivery_date) {
      setOrderFormError('Indicá la fecha estimada de entrega.');
      return;
    }
    if (orderForm.items.length === 0) {
      setOrderFormError('Agregá al menos un producto: buscalo, elegí la cantidad y pulsá «Agregar al pedido».');
      focusLater(() => productSearchRef.current);
      return;
    }
    const invalidIndex = orderForm.items.findIndex(it => checkQty(it.quantity).error);
    if (invalidIndex !== -1) {
      setOrderFormError('Revisá las cantidades marcadas en los productos agregados.');
      focusLater(() => document.getElementById(lineQtyId(invalidIndex)));
      return;
    }
    const conservedConflict = Object.entries(orderForm.conserved || {}).find(([idProduct, qty]) => {
      const item = orderForm.items.find(it => it.id_product === Number(idProduct));
      return !item || checkQty(item.quantity).cents < Math.round(qty * 100);
    });
    if (conservedConflict) {
      setOrderFormError(`Un producto tiene ${formatQty(conservedConflict[1])} unidades conservadas para esta orden: no se puede quitar ni bajar de esa cantidad. Liberalas primero desde el listado.`);
      return;
    }
    if (isPastDeliveryDate) {
      setOrderFormError('');
      setPastDateWarning('La fecha estimada de entrega es anterior a hoy. ¿Querés guardar la orden igual?');
      return;
    }
    await saveOrder(false);
  };

  // ── Transición de Estados (HU22) ──
  const loadStatusDetail = async (order) => {
    const res = await axios.get(`/api/orders/${order.id_order}`);
    const targets = res.data.revert_targets || [];
    setStatusDetail(res.data);
    setRevertTarget(prev => (targets.includes(prev) ? prev : targets[targets.length - 1] || ''));
    return res.data;
  };

  const handleOpenStatusModal = async (order) => {
    setStatusTargetOrder(order);
    setStatusDetail(null);
    setStatusNotes('');
    setStatusAction(NEXT_STATUS[order.status] ? 'advance' : 'revert');
    setRevertTarget('');
    setStatusError('');
    setStatusBlockers([]);
    setTreatmentValues({});
    setTreatmentErrors({});
    setServerFieldErrors({});
    setWorkshopConfirmed(false);
    setStatusRequestId(newRequestId());
    try {
      await loadStatusDetail(order);
    } catch (err) {
      console.error('Error al cargar la orden:', err);
      setStatusError(err.response?.data?.error || 'No se pudo cargar la situación actual de la orden.');
    }
  };

  const closeStatusModal = () => {
    setStatusTargetOrder(null);
    setStatusDetail(null);
  };

  // Mensaje final tras un cambio de estado con su efecto sobre el inventario
  const showStatusResult = (data) => {
    const enterProdHint = isAdmin && data.order?.status === 'en_produccion'
      ? ' Si fabricás unidades para esta orden, podés declarar los insumos utilizados desde «Registrar consumo de insumos».'
      : '';
    const msg = `${data.message} ${describeStockResult(data)}${enterProdHint}`.trim();
    if (data.critical_warnings?.length > 0 || data.short_items?.length > 0) {
      const detail = (data.critical_warnings || []).map(w => `${w.name} (saldo ${formatQty(w.current_stock)})`).join(', ');
      showFlash('warning', detail ? `${msg} Atención: quedaron en stock crítico ${detail}.` : msg, 12000);
    } else {
      showFlash('success', msg, 9000);
    }
  };

  const handleSuppliesSaved = (data) => {
    setSuppliesTargetOrder(null);
    const itemsDesc = (data.consumed_items || [])
      .map(it => `${formatQty(it.quantity)} ${it.unit} de ${it.name}`)
      .join(', ');
    const costText = data.total_cost !== undefined ? ` Costo interno: ${formatMoney(data.total_cost)}.` : '';
    const baseMsg = `${data.message}${itemsDesc ? ` (${itemsDesc}).` : ''}${costText}`;
    if (data.critical_supplies?.length > 0) {
      const crit = data.critical_supplies
        .map(c => `${c.name} (quedan ${formatQty(c.current_stock)} ${c.unit}, mín. ${formatQty(c.minimum_stock)})`)
        .join(', ');
      showFlash('warning', `${baseMsg} Atención: insumos en stock crítico: ${crit}.`, 12000);
    } else {
      showFlash('success', baseMsg, 9000);
    }
    fetchOrders();
  };

  // Errores de una operación de inventario: campos por renglón, versión vencida o entrega bloqueada
  const handleStockError = (err, { setError, setFieldErrors, reload }) => {
    const data = err.response?.data || {};
    if (data.field_errors) setFieldErrors(fieldErrorsMap(data));
    if (data.code === 'ORDER_STOCK_UNRESOLVED') setStatusBlockers(data.lines || []);
    if ((data.code === 'STALE_ORDER_STATE' || data.code === 'REQUEST_ID_CONFLICT') && reload) reload();
    setError(data.error || 'Error al actualizar la orden.');
  };

  // Ejecuta el cambio de estado; si falta stock, abre la advertencia con la opción de confirmar igual
  const runStatusRequest = async (order, request) => {
    try {
      const res = await request(false);
      showStatusResult(res.data);
      closeStatusModal();
      fetchOrders();
    } catch (err) {
      if (err.response?.data?.code === 'INSUFFICIENT_STOCK') {
        closeStatusModal();
        setMissingStockData({
          order,
          items: err.response.data.stock_check || err.response.data.missing,
          retry: request
        });
      } else {
        handleStockError(err, {
          setError: setStatusError,
          setFieldErrors: setServerFieldErrors,
          reload: () => { loadStatusDetail(order).catch(() => {}); setStatusRequestId(newRequestId()); }
        });
      }
    }
  };

  const handleConfirmStatusChange = async () => {
    const order = statusTargetOrder;
    if (!order || !statusDetail) return;

    if (statusAction === 'cancel') {
      const notes = statusNotes;
      closeStatusModal();
      await handleOpenCancelModal(order, notes);
      return;
    }

    const isCancelledOrder = order.status === 'cancelado';
    const wasActive = STOCK_CONSUMED_STATUSES.includes(order.status);
    const willBeActive = STOCK_CONSUMED_STATUSES.includes(revertTarget);
    const body = { reason: statusNotes, expected_version: statusDetail.row_version, request_id: statusRequestId };
    setServerFieldErrors({});

    if (statusAction === 'revert' && !isCancelledOrder && wasActive && !willBeActive) {
      const lines = linesFor(statusDetail.items, 'backed_qty');
      const check = validateDistribution(lines, EXIT_FIELDS, treatmentValues);
      setTreatmentErrors(check.errors);
      if (!check.valid) {
        setStatusError('Revisá la distribución de las unidades respaldadas.');
        return;
      }
      body.treatment = check.payload;
      body.workshop_control_confirmed = workshopConfirmed;
    }
    if (statusAction === 'revert' && isCancelledOrder) {
      const lines = linesFor(statusDetail.items, 'conserved_qty');
      if (lines.length > 0) {
        const check = validateDistribution(lines, REACTIVATION_FIELDS, treatmentValues, {
          perField: (line, v) => (v.reuse_qty > line.quantity ? 'No se pueden reutilizar más unidades que las pedidas.' : null)
        });
        setTreatmentErrors(check.errors);
        if (!check.valid) {
          setStatusError('Indicá qué pasa con las unidades conservadas antes de reactivar.');
          return;
        }
        body.conserved_decisions = check.payload;
      }
    }

    setAdvancingStatus(true);
    setStatusError('');
    const notes = statusNotes;
    const request = statusAction === 'revert'
      ? (allowNegative) => axios.post(`/api/orders/${order.id_order}/revert`, {
        ...body, target_status: revertTarget, allow_negative_stock: allowNegative
      })
      : (allowNegative) => axios.patch(`/api/orders/${order.id_order}/status`, {
        next_status: NEXT_STATUS[order.status],
        notes,
        expected_version: statusDetail.row_version,
        request_id: statusRequestId,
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
      fetchOrders();
    } finally {
      setForcingStock(false);
    }
  };

  // ── Cancelación (HU24) ──
  const handleOpenCancelModal = async (order, initialReason = '') => {
    if (order.status === 'entregado' || order.status === 'cancelado') return;
    setCancelTargetOrder(order);
    setCancelDetail(null);
    setCancelReason(initialReason);
    setCancelError('');
    setCancelValues({});
    setCancelErrors({});
    setCancelServerErrors({});
    setCancelRequestId(newRequestId());
    setCancelWorkshopConfirmed(false);
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      setCancelDetail(res.data);
    } catch (err) {
      setCancelError(err.response?.data?.error || 'No se pudo cargar la situación actual de la orden.');
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelDetail) return;
    const body = {
      cancellation_reason: cancelReason,
      expected_version: cancelDetail.row_version,
      request_id: cancelRequestId
    };
    if (STOCK_CONSUMED_STATUSES.includes(cancelDetail.status)) {
      const lines = linesFor(cancelDetail.items, 'backed_qty');
      const check = validateDistribution(lines, EXIT_FIELDS, cancelValues);
      setCancelErrors(check.errors);
      if (!check.valid) {
        setCancelError('Revisá la distribución de las unidades respaldadas.');
        return;
      }
      body.treatment = check.payload;
      body.workshop_control_confirmed = cancelWorkshopConfirmed;
    }
    setCancellingOrder(true);
    setCancelError('');
    setCancelServerErrors({});
    try {
      const res = await axios.post(`/api/orders/${cancelTargetOrder.id_order}/cancel`, body);
      showFlash('success', `${res.data.message} ${describeStockResult(res.data)}`.trim(), 8000);
      setCancelTargetOrder(null);
      fetchOrders();
    } catch (err) {
      handleStockError(err, {
        setError: setCancelError,
        setFieldErrors: setCancelServerErrors,
        reload: () => handleOpenCancelModal(cancelTargetOrder, cancelReason)
      });
    } finally {
      setCancellingOrder(false);
    }
  };

  // ── Liberación de unidades conservadas ──
  const handleOpenRelease = async (order) => {
    setReleaseValues({});
    setReleaseErrors({});
    setReleaseError('');
    setReleaseReason('');
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      setReleaseTarget({ order, detail: res.data, requestId: newRequestId() });
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'No se pudo cargar la orden.');
    }
  };

  const handleConfirmRelease = async () => {
    const lines = linesFor(releaseTarget.detail.items, 'conserved_qty');
    const check = validateDistribution(lines, RELEASE_FIELDS, releaseValues, { mode: 'max' });
    setReleaseErrors(check.errors);
    if (!check.valid) return;
    if (!check.payload.some(p => Number(p.return_qty) > 0 || Number(p.discard_qty) > 0)) {
      setReleaseError('Indicá al menos una cantidad a devolver o descartar.');
      return;
    }
    setSavingSecondary(true);
    setReleaseError('');
    try {
      const res = await axios.post(`/api/orders/${releaseTarget.order.id_order}/conserved-release`, {
        lines: check.payload,
        reason: releaseReason,
        expected_version: releaseTarget.detail.row_version,
        request_id: releaseTarget.requestId
      });
      showFlash('success', `${res.data.message} ${describeStockResult(res.data)}`.trim(), 8000);
      setReleaseTarget(null);
      fetchOrders();
    } catch (err) {
      handleStockError(err, { setError: setReleaseError, setFieldErrors: setReleaseErrors });
    } finally {
      setSavingSecondary(false);
    }
  };

  // ── Conciliación de órdenes anteriores a la corrección (Admin) ──
  const handleOpenReconcile = async (order) => {
    setReconcileValues({});
    setReconcileErrors({});
    setReconcileError('');
    setReconcileNotes('');
    try {
      const res = await axios.get(`/api/orders/${order.id_order}`);
      setReconcileTarget({ order, detail: res.data, requestId: newRequestId() });
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'No se pudo cargar la orden.');
    }
  };

  const handleConfirmReconcile = async () => {
    const detail = reconcileTarget.detail;
    const isActive = STOCK_CONSUMED_STATUSES.includes(detail.status);
    const field = isActive ? 'backed_qty' : 'conserved_qty';
    const lines = linesFor(detail.items, 'quantity');
    const fields = [{ key: field, label: isActive ? 'Respaldadas' : 'Conservadas' }];
    const check = validateDistribution(lines, fields, reconcileValues, {
      mode: 'max',
      perField: (line) => (['si', 'no'].includes(reconcileValues[line.id_order_product]?.reflects)
        ? null : 'Indicá si el saldo actual ya descontó estas unidades.')
    });
    setReconcileErrors(check.errors);
    if (!check.valid) return;
    setSavingSecondary(true);
    setReconcileError('');
    try {
      const res = await axios.post(`/api/orders/${reconcileTarget.order.id_order}/stock-reconciliation`, {
        lines: check.payload.map(p => ({ ...p, balance_reflects: reconcileValues[p.id_order_product].reflects === 'si' })),
        notes: reconcileNotes,
        expected_version: detail.row_version,
        request_id: reconcileTarget.requestId
      });
      showFlash('success', `${res.data.message} ${describeStockResult(res.data)}`.trim(), 8000);
      setReconcileTarget(null);
      fetchOrders();
    } catch (err) {
      handleStockError(err, { setError: setReconcileError, setFieldErrors: setReconcileErrors });
    } finally {
      setSavingSecondary(false);
    }
  };

  // ── Alta Rápida de Cliente (modal compartido) ──
  const handleQuickClientSaved = (data) => {
    const newCustomer = data.customer;
    setCustomers(prev => [...prev, newCustomer].sort((a, b) => a.name.localeCompare(b.name)));
    setOrderForm(prev => ({ ...prev, id_customer: newCustomer.id_customer }));
    setCustomerSearch('');
    setShowQuickClientModal(false);
    setOrderFormError('');
    setOrderFormNotice(`Cliente "${newCustomer.name}" registrado y seleccionado en la orden.`);
  };

  const updateDistribution = (setter, clearErrors) => (id, field, value) => {
    setter(prev => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }));
    if (clearErrors) clearErrors({});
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
              <DateInput id="orders-from" className="date-input-bare" label="Desde" value={fromDate} onChange={setFromDate} />
            </div>
            <div className="filter-input-wrap">
              <label htmlFor="orders-to">Hasta:</label>
              <DateInput id="orders-to" className="date-input-bare" label="Hasta" value={toDate} onChange={setToDate} />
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
                  const clientName = `${ord.customer_name || ''} ${ord.customer_last_name || ''}`.trim() || 'Cliente no registrado';
                  const daysLeft = daysFromToday(ord.delivery_date);
                  const isOverdue = IN_PROGRESS_STATUSES.includes(ord.status) && daysLeft < 0;
                  const pendingTotal = Number(ord.stock_pending_total);
                  const conservedTotal = Number(ord.stock_conserved_total);
                  const suppliesCount = Number(ord.supplies_consumptions_count || 0);
                  const canRelease = conservedTotal > 0 && NON_ACTIVE_STATUSES.includes(ord.status) && !ord.stock_review_required;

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
                      <td data-label="Estado">
                        <StatusBadge status={ord.status} />
                        <div className="stock-tags">
                          {ord.stock_review_required && <span className="stock-tag stock-tag-review">Conciliación pendiente</span>}
                          {pendingTotal > 0 && <span className="stock-tag stock-tag-short">Faltante {formatQty(pendingTotal)}</span>}
                          {conservedTotal > 0 && <span className="stock-tag stock-tag-kept">Conservadas {formatQty(conservedTotal)}</span>}
                          {suppliesCount > 0 && <span className="stock-tag stock-tag-supplies">Insumos ({suppliesCount})</span>}
                        </div>
                      </td>
                      <td className="col-right">
                        <div className="row-actions">
                          <button onClick={() => setDetailOrderId(ord.id_order)} className="btn-action-icon btn-action-view" title="Ver Ficha Técnica">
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
                          {isAdmin && ord.status === 'en_produccion' && (
                            <button
                              onClick={() => setSuppliesTargetOrder(ord)}
                              className="btn-action-icon btn-action-stock"
                              title="Registrar consumo de insumos"
                            >
                              <Layers size={15} />
                            </button>
                          )}
                          {canRelease && (
                            <button onClick={() => handleOpenRelease(ord)} className="btn-action-icon btn-action-stock" title="Liberar unidades conservadas">
                              <PackageOpen size={15} />
                            </button>
                          )}
                          {isAdmin && ord.stock_review_required && (
                            <button onClick={() => handleOpenReconcile(ord)} className="btn-action-icon btn-action-edit" title="Conciliar inventario">
                              <ClipboardCheck size={15} />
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
                <button type="button" onClick={closeOrderModal} className="close-btn" title="Cerrar">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSubmitOrder} noValidate>
                <div className="modal-body">
                  <AlertMessage type="error">{orderFormError}</AlertMessage>
                  <AlertMessage type="success" onClose={() => setOrderFormNotice('')}>{orderFormNotice}</AlertMessage>
                  {Object.keys(orderForm.conserved || {}).length > 0 && (
                    <AlertMessage type="info">
                      Esta orden tiene unidades conservadas de una producción anterior. Al volver a producción se reutilizan sin nuevo descuento.
                      No se puede quitar ese producto ni bajar su cantidad por debajo de lo conservado.
                    </AlertMessage>
                  )}

                  <div className="order-header-grid">
                    <div className="form-group">
                      <div className="form-label-row">
                        <label htmlFor={selectedCustomer ? undefined : 'customer-search'} id="customer-label">Cliente (*) :</label>
                        <button
                          type="button"
                          onClick={() => setShowQuickClientModal(true)}
                          className="btn-link"
                        >
                          <UserPlus size={14} /> + Nuevo Cliente
                        </button>
                      </div>
                      {selectedCustomer ? (
                        <div className="customer-selected" role="group" aria-labelledby="customer-label">
                          <div className="customer-selected-info">
                            <strong className="customer-name">
                              {selectedCustomer.name} {selectedCustomer.last_name}
                              {selectedCustomer.is_active === false && (
                                <span className="stock-tag stock-tag-review" style={{ marginLeft: '6px' }}>Inactivo</span>
                              )}
                            </strong>
                            <span className="customer-contact">{selectedCustomer.phone || selectedCustomer.email || 'Sin contacto'}</span>
                          </div>
                          <button type="button" ref={changeCustomerRef} onClick={handleChangeCustomer} className="action-btn">
                            Cambiar cliente
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="product-search">
                            <Search size={16} color="#94a3b8" aria-hidden="true" />
                            <input
                              id="customer-search"
                              ref={customerSearchRef}
                              type="search"
                              className="form-control"
                              placeholder="Buscar por nombre, teléfono o email..."
                              autoComplete="off"
                              value={customerSearch}
                              onChange={(e) => setCustomerSearch(e.target.value)}
                              onKeyDown={preventEnterSubmit}
                              aria-describedby="customer-search-hint"
                              aria-controls={customerResults.length > 0 ? 'customer-results' : undefined}
                            />
                          </div>
                          <span id="customer-search-hint" className="form-hint">
                            Escribí para ver los clientes sugeridos y pulsá «Elegir».
                          </span>
                          {customerTerm && (customerResults.length === 0 ? (
                            <p className="form-hint" role="status">
                              No hay clientes que coincidan con «{customerSearch.trim()}». Podés registrarlo con «+ Nuevo Cliente».
                            </p>
                          ) : (
                            <ul id="customer-results" className="product-results" aria-label="Clientes sugeridos">
                              {customerResults.map(c => (
                                <li key={c.id_customer}>
                                  <button
                                    type="button"
                                    className="product-result customer-result"
                                    onClick={() => handleChooseCustomer(c)}
                                    aria-label={`Elegir ${c.name} ${c.last_name || ''}, ${c.phone || c.email || 'sin contacto'}`}
                                  >
                                    <span className="customer-result-info">
                                      <span className="product-result-name">{c.name} {c.last_name}</span>
                                      <span className="customer-contact">{c.phone || c.email || 'Sin contacto'}</span>
                                    </span>
                                    <span className="product-result-action">Elegir</span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ))}
                        </>
                      )}
                    </div>

                    <div className="form-group">
                      <label htmlFor="order-delivery-date">Fecha Estimada de Entrega (*) :</label>
                      <DateInput
                        id="order-delivery-date"
                        label="Fecha Estimada de Entrega"
                        value={orderForm.delivery_date}
                        onChange={(iso) => setOrderForm(prev => ({ ...prev, delivery_date: iso }))}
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

                  <h4 className="section-title" style={{ color: '#c4b5fd', marginBottom: 0 }}>Productos del pedido</h4>

                  {/* Selección previa: buscar → elegir → revisar cantidad → agregar */}
                  <div className="product-picker">
                    <div className="form-group">
                      <label htmlFor="product-search">Buscar producto</label>
                      <div className="product-search">
                        <Search size={16} color="#94a3b8" aria-hidden="true" />
                        <input
                          id="product-search"
                          ref={productSearchRef}
                          type="search"
                          className="form-control"
                          placeholder="Buscar por nombre..."
                          autoComplete="off"
                          value={productSearch}
                          onChange={(e) => handleProductSearchChange(e.target.value)}
                          onKeyDown={preventEnterSubmit}
                          aria-describedby="product-search-hint"
                          aria-controls={productResults.length > 0 ? 'product-results' : undefined}
                        />
                      </div>
                      <span id="product-search-hint" className="form-hint">
                        Escribí parte del nombre para ver los productos sugeridos. Ninguna opción se elige automáticamente: pulsá «Elegir» en el que querés agregar.
                      </span>
                    </div>

                    {!searchTerm ? null : productsCatalog.length === 0 ? (
                      <p className="form-hint">No hay productos activos en el catálogo.</p>
                    ) : productResults.length === 0 ? (
                      <p className="form-hint" role="status">No hay productos activos que coincidan con «{productSearch.trim()}».</p>
                    ) : (
                      <ul id="product-results" className="product-results" aria-label="Resultados de productos">
                        {productResults.map(p => {
                          const added = addedProductIds.has(p.id_product);
                          const chosen = selectedProductId === p.id_product;
                          const unit = p.unit_of_measurement || 'unid.';
                          return (
                            <li key={p.id_product}>
                              <button
                                type="button"
                                className={`product-result${chosen ? ' is-chosen' : ''}${added ? ' is-added' : ''}`}
                                onClick={() => handleChooseProduct(p)}
                                aria-pressed={added ? undefined : chosen}
                                aria-label={added
                                  ? `${p.name}, ya agregado. Ir a su cantidad en el detalle`
                                  : `Elegir ${p.name}, ${formatMoney(priceFor(p))} por ${unit}`}
                              >
                                <span className="product-result-name">{p.name}</span>
                                <span className="product-result-unit">{unit}</span>
                                <span className="product-result-price">{formatMoney(priceFor(p))}</span>
                                <span className="product-result-action">{added ? 'Ya agregado' : chosen ? 'Elegido' : 'Elegir'}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {selectedProduct && (
                      <div
                        ref={selectionRef}
                        tabIndex={-1}
                        role="group"
                        aria-labelledby="product-selection-title"
                        className={`product-selection${pendingSelectionWarning ? ' has-warning' : ''}`}
                      >
                        {pendingSelectionWarning && (
                          <span className="field-error" role="alert">
                            Hay un producto seleccionado sin agregar. Agregalo al pedido o descartá la selección antes de guardar.
                          </span>
                        )}
                        <span id="product-selection-title" className="product-selection-label">Producto seleccionado</span>
                        <strong className="product-selection-name">{selectedProduct.name}</strong>
                        <span className="product-selection-price">
                          Precio aplicado: {formatMoney(draftPrice)} por {selectedProduct.unit_of_measurement || 'unid.'}
                          {orderForm.frozenPrices?.[selectedProduct.id_product] !== undefined && ' (precio original de esta orden)'}
                        </span>
                        <div className="product-selection-row">
                          <div className="form-group">
                            <label htmlFor="draft-qty">Cantidad</label>
                            <div className="qty-with-unit">
                              <input
                                id="draft-qty"
                                ref={draftQtyRef}
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                className={`form-control${draftQtyCheck.error ? ' input-error' : ''}`}
                                value={draftQty}
                                onChange={(e) => setDraftQty(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddSelection(); } }}
                                aria-invalid={Boolean(draftQtyCheck.error)}
                                aria-describedby={draftQtyCheck.error ? 'draft-qty-error' : undefined}
                              />
                              <span>{selectedProduct.unit_of_measurement || 'unid.'}</span>
                            </div>
                            {draftQtyCheck.error && <span id="draft-qty-error" className="field-error">{draftQtyCheck.error}</span>}
                          </div>
                          <div className="draft-subtotal">
                            <span className="product-selection-label">Subtotal a agregar</span>
                            <strong>{draftQtyCheck.error ? '—' : formatMoney(draftSubtotal)}</strong>
                            <span className="form-hint">Todavía no suma al total del pedido.</span>
                          </div>
                        </div>
                        <div className="product-selection-actions">
                          <button type="button" onClick={handleDiscardSelection} className="btn-secondary">
                            <X size={16} /> Descartar selección
                          </button>
                          <button type="button" onClick={handleAddSelection} className="btn-primary" disabled={Boolean(draftQtyCheck.error)}>
                            <Plus size={16} /> Agregar al pedido
                          </button>
                        </div>
                      </div>
                    )}

                    <p className="picker-notice" role="status">{pickerNotice}</p>
                  </div>

                  <h5 className="order-lines-title">Productos agregados</h5>
                  <div className="mini-table-wrap">
                    <table className="mini-table order-lines-table">
                      <thead>
                        <tr>
                          <th>PRODUCTO</th>
                          <th className="col-right" style={{ width: '110px' }}>CANTIDAD</th>
                          <th style={{ width: '80px' }}>UNIDAD</th>
                          <th className="col-right" style={{ width: '130px' }}>PRECIO APLICADO</th>
                          <th className="col-right" style={{ width: '130px' }}>SUBTOTAL</th>
                          <th style={{ width: '90px', textAlign: 'center' }}>ACCIÓN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orderForm.items.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="table-empty" style={{ padding: '20px' }}>
                              Todavía no agregaste productos. Buscá un producto, elegí la cantidad y agregalo al pedido.
                            </td>
                          </tr>
                        ) : (
                          orderForm.items.map((it, idx) => {
                            const conserved = orderForm.conserved?.[it.id_product];
                            const inactive = !productsCatalog.some(p => p.id_product === it.id_product);
                            const qtyError = lineQtyError(it);
                            const errorId = `${lineQtyId(idx)}-error`;
                            return (
                              <tr key={it.key || `${it.id_product}-${idx}`}>
                                <td data-label="Producto" className="order-line-product">
                                  <span className="order-line-name">{it.name}</span>
                                  {inactive && <span className="stock-tag stock-tag-review">Inactivo</span>}
                                  {conserved && (
                                    <span className="form-hint">
                                      Conservadas: {formatQty(conserved)} {it.unit_of_measurement} — no se puede quitar ni bajar de esa cantidad.
                                    </span>
                                  )}
                                </td>
                                <td data-label="Cantidad" className="col-right">
                                  <input
                                    id={lineQtyId(idx)}
                                    type="text"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    className={`form-control order-line-qty${qtyError ? ' input-error' : ''}`}
                                    value={it.quantity}
                                    onChange={(e) => handleQuantityChange(idx, e.target.value)}
                                    onKeyDown={preventEnterSubmit}
                                    aria-label={`Cantidad de ${it.name}`}
                                    aria-invalid={Boolean(qtyError)}
                                    aria-describedby={qtyError ? errorId : undefined}
                                  />
                                  {qtyError && <span id={errorId} className="field-error">{qtyError}</span>}
                                </td>
                                <td data-label="Unidad" style={{ color: '#94a3b8' }}>{it.unit_of_measurement}</td>
                                <td data-label="Precio aplicado" className="col-right" style={{ color: '#ffffff' }}>{formatMoney(it.unit_price)}</td>
                                <td data-label="Subtotal" className="col-right" style={{ fontWeight: 600, color: '#a5b4fc' }}>
                                  {qtyError ? '—' : formatMoney(itemSubtotal(it))}
                                </td>
                                <td className="order-line-action">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItemRow(idx)}
                                    className="action-btn order-line-remove"
                                    aria-label={`Quitar ${it.name}`}
                                    title={conserved ? 'Tiene unidades conservadas: liberalas antes de quitar el renglón' : `Quitar ${it.name}`}
                                    disabled={Boolean(conserved)}
                                  >
                                    <Trash2 size={14} /> Quitar
                                  </button>
                                </td>
                              </tr>
                            );
                          })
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
                  <button type="button" onClick={closeOrderModal} className="btn-secondary">Cancelar</button>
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
        {detailOrderId && (
          <OrderDetailModal
            orderId={detailOrderId}
            onClose={() => setDetailOrderId(null)}
            onLoadError={(message) => { setDetailOrderId(null); showFlash('error', message); }}
            onRegisterSupplies={isAdmin ? (ord) => { setDetailOrderId(null); setSuppliesTargetOrder(ord); } : undefined}
          />
        )}

        {/* MODAL 9: CONSUMO EXPLÍCITO DE INSUMOS EN PRODUCCIÓN (HU15 B1, ADMIN) */}
        {suppliesTargetOrder && (
          <OrderSuppliesModal
            order={suppliesTargetOrder}
            onClose={() => setSuppliesTargetOrder(null)}
            onSaved={handleSuppliesSaved}
          />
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
          const statusHistory = statusDetail?.history || [];
          const revertTargets = statusDetail?.revert_targets || [];
          const items = statusDetail?.items || [];

          const wasConsumed = STOCK_CONSUMED_STATUSES.includes(currentStatus);
          const willConsume = STOCK_CONSUMED_STATUSES.includes(revertTarget);
          const needsTreatment = isRevert && !isCancelled && wasConsumed && !willConsume;
          const conservedLines = linesFor(items, 'conserved_qty');
          const needsConservedDecision = isRevert && isCancelled && conservedLines.length > 0;
          const pendingLines = linesFor(items, 'pending_qty');
          const deliveredLines = linesFor(items, 'delivered_qty');
          const blockers = statusBlockers.length > 0 ? statusBlockers : (statusDetail?.delivery_blockers || []);
          const deliveryBlocked = statusAction === 'advance' && next === 'entregado' && blockers.length > 0;
          const reviewBlocked = statusDetail?.stock_review_required && (needsTreatment || (isRevert && isCancelled) || (statusAction === 'advance' && next === 'entregado'));
          const confirmDisabled = advancingStatus || !statusDetail || (isRevert && !revertTarget) || deliveryBlocked || reviewBlocked;

          let revertNote = `La orden pasa a ${statusLabel(revertTarget)}. El stock no se modifica.`;
          if (needsTreatment) {
            revertNote = `La orden sale de producción hacia ${statusLabel(revertTarget)}. Indicá qué pasa con cada unidad respaldada; nada vuelve al stock sin tu confirmación.`;
            if (pendingLines.length > 0) revertNote += ' El faltante sin cobertura se libera aparte: no son unidades físicas.';
          } else if (isCancelled && willConsume) {
            revertNote = `La orden se reactiva en ${statusLabel(revertTarget)}: se reutilizan las conservadas útiles y se afecta al stock solo el resto de la demanda.`;
          } else if (isCancelled) {
            revertNote = `La orden se reactiva en ${statusLabel(revertTarget)}. Las conservadas útiles se aplicarán una sola vez al volver a producción.`;
          }
          if (revertTarget === 'pendiente') revertNote += ' Podrá editarse nuevamente.';

          return (
            <div className="modal-overlay">
              <div className="modal-content" style={{ maxWidth: '720px' }}>
                <div className="modal-header">
                  <h3 className="modal-title">Actualizar Estado: {statusTargetOrder.order_number}</h3>
                  <button onClick={closeStatusModal} className="close-btn" title="Cerrar">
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
                  {!statusDetail && !statusError && <p className="form-hint">Cargando situación actual de la orden...</p>}

                  <div className="stepper-timeline">
                    {STATUS_FLOW.map((st, i) => {
                      const isPast = i < currentIndex;
                      const isCurrent = i === currentIndex;
                      const isNext = i === currentIndex + 1;
                      // Si la orden retrocedió, se toma la última vez que alcanzó cada paso
                      const reachedAt = [...statusHistory].reverse().find(hItem => hItem.new_status === st)?.created_at;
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
                        <input type="radio" name="status-action" checked={statusAction === 'advance'} onChange={() => { setStatusAction('advance'); setStatusError(''); }} />
                        <span>Avanzar orden a:</span>
                        <span className="status-option-pill" style={statusPillStyle(next)}>
                          {NextIcon ? <NextIcon size={14} /> : <ArrowRight size={14} />} {statusLabel(next)}
                        </span>
                      </label>
                    )}

                    {revertTargets.length > 0 && (
                      <label className="status-option">
                        <input type="radio" name="status-action" checked={isRevert} onChange={() => { setStatusAction('revert'); setStatusError(''); }} />
                        <span>{isCancelled ? 'Reactivar orden en:' : 'Volver orden a:'}</span>
                        <span className="status-option-pill" style={statusPillStyle(revertTarget || 'pendiente')}>
                          {isCancelled ? <RotateCcw size={14} /> : <ArrowLeft size={14} />}
                          {revertTargets.length > 1 ? (
                            <select
                              value={revertTarget}
                              aria-label="Estado destino"
                              onChange={(e) => { setRevertTarget(e.target.value); setStatusAction('revert'); setTreatmentErrors({}); setStatusError(''); }}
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
                        <input type="radio" name="status-action" checked={statusAction === 'cancel'} onChange={() => { setStatusAction('cancel'); setStatusError(''); }} />
                        <span>Cancelar orden de trabajo</span>
                        <span className="status-option-pill" style={statusPillStyle('cancelado')}>
                          <Ban size={14} /> CANCELAR
                        </span>
                      </label>
                    )}

                    {statusAction === 'advance' && next === 'en_produccion' && (
                      <div className="status-option-note">
                        <AlertMessage type="info">
                          Al avanzar a Producción se afectan al stock las cantidades de cada producto.
                          {conservedLines.length > 0 && ` Se reutilizan sin nuevo descuento las conservadas: ${conservedLines.map(l => `${formatQty(l.target / 100)} ${l.unit} de ${l.name}`).join(', ')}.`}
                          {' '}Si no alcanza el saldo, se pedirá confirmación.
                          {isAdmin && ' Una vez en producción podrás declarar los insumos utilizados si fabricás unidades para esta orden.'}
                        </AlertMessage>
                      </div>
                    )}

                    {statusAction === 'advance' && next === 'completado' && statusDetail && (
                      <div className="status-option-note">
                        <AlertMessage type={(statusDetail.supplies_consumed || []).length === 0 ? 'warning' : 'info'}>
                          {(statusDetail.supplies_consumed || []).length === 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <span>
                                <strong>Recordatorio de materiales:</strong> si hubo fabricación propia para esta orden, recordá registrar los insumos utilizados antes de completarla (solo administrador). Si el pedido se cubrió con stock existente, unidades conservadas o compra a terceros, podés completar sin registrar consumo.
                              </span>
                              {isAdmin && (
                                <div>
                                  <button
                                    type="button"
                                    className="action-btn"
                                    onClick={() => { const target = statusTargetOrder; closeStatusModal(); setSuppliesTargetOrder(target); }}
                                  >
                                    <Layers size={14} /> Registrar consumo de insumos ahora
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span>
                              Esta orden registra {statusDetail.supplies_consumed.length} consumo(s) de insumos. Si necesitás agregar consumos parciales adicionales, podés hacerlo antes de completarla.
                            </span>
                          )}
                        </AlertMessage>
                      </div>
                    )}

                    {deliveryBlocked && (
                      <div className="status-option-note">
                        <AlertMessage type="error">
                          <strong>No se puede entregar todavía.</strong>
                          <ul className="compact-list">
                            {blockers.map((b, i) => <li key={b.id_order_product || i}>{b.message}</li>)}
                          </ul>
                          {isAdmin
                            ? 'Regularizalo con una carga real o un conteo de unidades libres en Productos, o conciliá la orden.'
                            : 'Avisale a un administrador para que registre la carga o concilie la orden.'}
                        </AlertMessage>
                      </div>
                    )}

                    {reviewBlocked && !deliveryBlocked && (
                      <div className="status-option-note">
                        <AlertMessage type="warning">
                          Esta orden tiene datos de inventario anteriores a la corrección pendientes de conciliación.
                          {isAdmin ? ' Usá «Conciliar inventario» en el listado antes de esta operación.' : ' Un administrador debe conciliarla antes de esta operación.'}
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

                  {needsTreatment && !reviewBlocked && (
                    <div className="treatment-block">
                      <div className="section-title">Tratamiento de las unidades respaldadas</div>
                      {linesFor(items, 'backed_qty').length > 0 ? (
                        <StockDistribution
                          lines={linesFor(items, 'backed_qty')}
                          fields={EXIT_FIELDS}
                          values={treatmentValues}
                          onChange={updateDistribution(setTreatmentValues, setServerFieldErrors)}
                          errors={treatmentErrors}
                          serverErrors={serverFieldErrors}
                          targetLabel="Respaldadas"
                        />
                      ) : (
                        <p className="form-hint">No hay unidades respaldadas para distribuir.</p>
                      )}
                      {pendingLines.length > 0 && (
                        <p className="form-hint">
                          Faltante que se libera (compromiso sin unidades): {pendingLines.map(l => `${formatQty(l.target / 100)} ${l.unit} de ${l.name}`).join(', ')}.
                        </p>
                      )}
                      <p className="form-hint">
                        Devueltas: vuelven al stock general para otros pedidos. Conservadas: quedan fuera del stock para retomar esta orden.
                        No utilizables: consumidas, dañadas o perdidas; no vuelven al inventario.
                      </p>
                      {deliveredLines.length > 0 && (
                        <label className="checkbox-row">
                          <input type="checkbox" checked={workshopConfirmed} onChange={(e) => setWorkshopConfirmed(e.target.checked)} />
                          <span>Confirmo que las unidades entregadas que se devuelven o conservan regresaron efectivamente al taller (devolución del cliente). Entregadas: {deliveredLines.map(l => `${formatQty(l.target / 100)} ${l.unit} de ${l.name}`).join(', ')}.</span>
                        </label>
                      )}
                    </div>
                  )}

                  {needsConservedDecision && !reviewBlocked && (
                    <div className="treatment-block">
                      <div className="section-title">Trabajo conservado de la cancelación</div>
                      <StockDistribution
                        lines={conservedLines}
                        fields={REACTIVATION_FIELDS}
                        values={treatmentValues}
                        onChange={updateDistribution(setTreatmentValues, setServerFieldErrors)}
                        errors={treatmentErrors}
                        serverErrors={serverFieldErrors}
                        targetLabel="Conservadas"
                        extraColumn={{
                          label: 'A producir/afectar',
                          render: (line, row) => {
                            const reuse = Number(String(row.reuse_qty || '0').replace(',', '.')) || 0;
                            return `${formatQty(Math.max(line.quantity / 100 - reuse, 0))} ${line.unit}`;
                          }
                        }}
                      />
                      <p className="form-hint">
                        Las útiles no se vuelven a descontar. El resto de la demanda se afecta al volver a producción.
                        Las no utilizables no generan reintegro.
                      </p>
                    </div>
                  )}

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
                  <button type="button" onClick={closeStatusModal} className="btn-secondary">Cancelar</button>
                  <button type="button" onClick={handleConfirmStatusChange} className="btn-primary" disabled={confirmDisabled}>
                    {advancingStatus ? 'Guardando...' : 'Confirmar Cambio'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL 4: ALERTA DE STOCK INSUFICIENTE (HU23) */}
        {missingStockData && (() => {
          const showReuse = missingStockData.items.some(m => Number(m.reused) > 0);
          return (
            <div className="modal-overlay">
              <div className="modal-content modal-danger" style={{ maxWidth: '640px' }}>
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

                  <div className="stock-alert-box mini-table-wrap">
                    <table className="missing-table">
                      <thead>
                        <tr>
                          <th>PRODUCTO</th>
                          <th style={{ textAlign: 'right' }}>SALDO NETO</th>
                          {showReuse && <th style={{ textAlign: 'right' }}>REUTILIZA</th>}
                          <th style={{ textAlign: 'right' }}>A AFECTAR</th>
                          <th style={{ textAlign: 'right' }}>FALTANTE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {missingStockData.items.map((m) => {
                          const unit = m.unit ? ` ${m.unit}` : '';
                          return (
                            <tr key={m.id_product}>
                              <td style={{ fontWeight: 600, color: '#ffffff' }}>{m.name}</td>
                              <td style={{ textAlign: 'right' }}>{formatQty(m.current_stock)}{unit}</td>
                              {showReuse && <td style={{ textAlign: 'right' }}>{formatQty(m.reused)}{unit}</td>}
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
                    «Avanzar igual» registra el faltante y no genera existencias: el saldo neto puede quedar negativo.
                    La orden podrá completarse, pero no entregarse hasta que una carga real o un conteo de unidades libres respalde lo que falta.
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
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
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
          );
        })()}

        {/* MODAL 5: CANCELACIÓN DE PEDIDO Y TRATAMIENTO DE INVENTARIO (HU24) */}
        {cancelTargetOrder && (() => {
          const detail = cancelDetail;
          const inProduction = detail && STOCK_CONSUMED_STATUSES.includes(detail.status);
          const backedLines = linesFor(detail?.items, 'backed_qty');
          const pendingLines = linesFor(detail?.items, 'pending_qty');
          const conservedLines = linesFor(detail?.items, 'conserved_qty');
          const deliveredLines = linesFor(detail?.items, 'delivered_qty');
          const reviewBlocked = inProduction && detail.stock_review_required;
          return (
            <div className="modal-overlay">
              <div className="modal-content modal-danger" style={{ maxWidth: inProduction ? '720px' : '520px' }}>
                <div className="modal-header">
                  <h3 className="modal-title">Confirmar Cancelación de Pedido: {cancelTargetOrder.order_number}</h3>
                  <button onClick={() => setCancelTargetOrder(null)} className="close-btn" title="Cerrar">
                    <X size={20} />
                  </button>
                </div>

                <div className="modal-body">
                  <AlertMessage type="error">{cancelError}</AlertMessage>
                  {!detail && !cancelError && <p className="form-hint">Cargando situación actual de la orden...</p>}

                  {reviewBlocked && (
                    <AlertMessage type="warning">
                      Esta orden tiene datos de inventario anteriores a la corrección pendientes de conciliación.
                      {isAdmin ? ' Conciliala desde el listado antes de cancelarla.' : ' Un administrador debe conciliarla antes de cancelarla.'}
                    </AlertMessage>
                  )}

                  {inProduction && !reviewBlocked && (
                    <>
                      <AlertMessage type="warning">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                          <span><strong>ATENCIÓN:</strong> Esta orden se encuentra actualmente</span>
                          <StatusBadge status={detail.status} />
                        </div>
                        Indicá qué pasa con cada unidad respaldada. Nada vuelve al stock sin tu confirmación.
                      </AlertMessage>
                      {backedLines.length > 0 && (
                        <StockDistribution
                          lines={backedLines}
                          fields={EXIT_FIELDS}
                          values={cancelValues}
                          onChange={updateDistribution(setCancelValues, setCancelServerErrors)}
                          errors={cancelErrors}
                          serverErrors={cancelServerErrors}
                          targetLabel="Respaldadas"
                        />
                      )}
                      {pendingLines.length > 0 && (
                        <p className="form-hint">
                          Faltante que se libera al cerrar el compromiso (no son unidades físicas): {pendingLines.map(l => `${formatQty(l.target / 100)} ${l.unit} de ${l.name}`).join(', ')}.
                        </p>
                      )}
                      <p className="form-hint">
                        Efecto en el saldo: suma las devueltas y el faltante liberado. Las conservadas y las no utilizables no lo modifican.
                      </p>
                      {deliveredLines.length > 0 && (
                        <label className="checkbox-row">
                          <input type="checkbox" checked={cancelWorkshopConfirmed} onChange={(e) => setCancelWorkshopConfirmed(e.target.checked)} />
                          <span>Confirmo que las unidades entregadas que se devuelven o conservan regresaron efectivamente al taller (devolución del cliente). Esta orden fue entregada: {deliveredLines.map(l => `${formatQty(l.target / 100)} ${l.unit} de ${l.name}`).join(', ')}.</span>
                        </label>
                      )}
                    </>
                  )}

                  {!inProduction && conservedLines.length > 0 && (
                    <AlertMessage type="info">
                      La orden conserva trabajo de una producción anterior ({conservedLines.map(l => `${formatQty(l.target / 100)} ${l.unit} de ${l.name}`).join(', ')}).
                      Seguirá conservado; podés liberarlo después desde el listado.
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
                    disabled={cancellingOrder || !detail || reviewBlocked}
                  >
                    {cancellingOrder ? 'Cancelando...' : 'Confirmar Cancelación'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL 6: LIBERACIÓN DE UNIDADES CONSERVADAS */}
        {releaseTarget && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: '680px' }}>
              <div className="modal-header">
                <h3 className="modal-title">Liberar unidades conservadas: {releaseTarget.order.order_number}</h3>
                <button onClick={() => setReleaseTarget(null)} className="close-btn" title="Cerrar"><X size={20} /></button>
              </div>
              <div className="modal-body">
                <AlertMessage type="error">{releaseError}</AlertMessage>
                <p>
                  Las unidades conservadas están fuera del stock general. Devolvelas si sirven para otros pedidos o descartalas si ya no son útiles.
                  Lo que no indiques sigue conservado para esta orden.
                </p>
                <StockDistribution
                  lines={linesFor(releaseTarget.detail.items, 'conserved_qty')}
                  fields={RELEASE_FIELDS}
                  values={releaseValues}
                  onChange={updateDistribution(setReleaseValues)}
                  errors={releaseErrors}
                  targetLabel="Conservadas"
                />
                <div className="form-group">
                  <label>Motivo (recomendado)</label>
                  <textarea className="form-control" rows="2" value={releaseReason} onChange={(e) => setReleaseReason(e.target.value)}
                    placeholder="Ej: El cliente no retomará el pedido; los banners sirven para stock." />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setReleaseTarget(null)} className="btn-secondary">Cancelar</button>
                <button type="button" onClick={handleConfirmRelease} className="btn-primary" disabled={savingSecondary}>
                  {savingSecondary ? 'Guardando...' : 'Confirmar liberación'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 7: CONCILIACIÓN DE INVENTARIO (ADMIN) */}
        {reconcileTarget && (() => {
          const detail = reconcileTarget.detail;
          const isActive = STOCK_CONSUMED_STATUSES.includes(detail.status);
          const field = isActive ? 'backed_qty' : 'conserved_qty';
          return (
            <div className="modal-overlay">
              <div className="modal-content" style={{ maxWidth: '760px' }}>
                <div className="modal-header">
                  <div>
                    <span className="modal-kicker">Conciliación de datos anteriores a la corrección</span>
                    <h3 className="modal-title">{detail.order_number} <StatusBadge status={detail.status} /></h3>
                  </div>
                  <button onClick={() => setReconcileTarget(null)} className="close-btn" title="Cerrar"><X size={20} /></button>
                </div>
                <div className="modal-body">
                  <AlertMessage type="error">{reconcileError}</AlertMessage>
                  <AlertMessage type="info">
                    {detail.stock_review_note || 'La situación de inventario de esta orden no pudo reconstruirse con certeza.'}{' '}
                    Verificá físicamente cada producto antes de registrar la conciliación.
                  </AlertMessage>
                  <p className="form-hint">
                    {isActive
                      ? 'Respaldadas: unidades que existen y están afectadas a esta orden. El resto de la cantidad pedida queda como faltante y bloquea la entrega hasta regularizarlo.'
                      : 'Conservadas: unidades útiles guardadas para retomar esta orden, fuera del stock general.'}
                    {' '}«¿El saldo ya las descontó?»: elegí «No» si el saldo actual todavía cuenta esas unidades como libres; se descontarán ahora con un movimiento auditado.
                  </p>
                  <StockDistribution
                    lines={linesFor(detail.items, 'quantity')}
                    fields={[{ key: field, label: isActive ? 'Respaldadas' : 'Conservadas' }]}
                    values={reconcileValues}
                    onChange={updateDistribution(setReconcileValues)}
                    errors={reconcileErrors}
                    targetLabel="Pedidas"
                    extraColumn={{
                      label: '¿El saldo ya las descontó?',
                      render: (line, row) => (
                        <select
                          className="form-control distribution-input"
                          aria-label={`El saldo ya descontó ${line.name}`}
                          value={row.reflects || ''}
                          onChange={(e) => updateDistribution(setReconcileValues)(line.id_order_product, 'reflects', e.target.value)}
                        >
                          <option value="">Elegir...</option>
                          <option value="si">Sí, ya descontado</option>
                          <option value="no">No, descontar ahora</option>
                        </select>
                      )
                    }}
                  />
                  <div className="form-group">
                    <label>Nota de la verificación (recomendada)</label>
                    <textarea className="form-control" rows="2" value={reconcileNotes} onChange={(e) => setReconcileNotes(e.target.value)}
                      placeholder="Ej: Conteo en depósito del 05/11: 1 banner terminado, falta imprimir el segundo." />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" onClick={() => setReconcileTarget(null)} className="btn-secondary">Cancelar</button>
                  <button type="button" onClick={handleConfirmReconcile} className="btn-primary" disabled={savingSecondary}>
                    {savingSecondary ? 'Guardando...' : 'Registrar conciliación'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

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

        {/* MODAL 8: ALTA RÁPIDA DE CLIENTES (reutiliza CustomerFormModal) */}
        {showQuickClientModal && (
          <CustomerFormModal
            mode="create"
            quickMode
            zIndex={1100}
            onClose={() => setShowQuickClientModal(false)}
            onSaved={handleQuickClientSaved}
          />
        )}
      </div>
    </Layout>
  );
};

export default Pedidos;
