import { useState, useEffect } from 'react';
import axios from 'axios';
import { useSearchParams } from 'react-router-dom';
import { Search, RotateCcw, FileDown, Eye, RefreshCw, Info, AlertTriangle } from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import OrderDetailModal from '../components/OrderDetailModal';
import DateInput from '../components/DateInput';
import useReport from '../hooks/useReport';
import { useAuth } from '../context/AuthContext';
import {
  formatMoney, formatQty, formatSignedQty, formatIsoDate, formatIsoDateTime, workshopToday, workshopMonthStart
} from '../utils/format';
import { movementLabel } from '../utils/stockLabels';
import './Pedidos.css';
import './Informes.css';

const STATUS_OPTIONS = [
  ['all', 'Todos los estados'], ['pendiente', 'Pendiente'], ['en_diseno', 'En Diseño'], ['en_produccion', 'En Producción'],
  ['completado', 'Completado'], ['entregado', 'Entregado'], ['cancelado', 'Cancelado']
];
const MOVEMENT_OPTIONS = ['alta', 'carga', 'ajuste', 'consumo', 'reintegro', 'liberacion', 'cobertura'];
const CLASSIFICATION = {
  faltante: { text: 'Faltante', className: 'pill-danger' },
  agotado: { text: 'Agotado', className: 'pill-warning' },
  critico: { text: 'Crítico', className: 'pill-info' }
};

// Valores iniciales (funciones estables: se recalculan al limpiar)
const periodDefaults = () => ({ from: workshopMonthStart(), to: workshopToday() });
const ordersDefaults = () => ({ ...periodDefaults(), date_type: 'creation', customer: 'all', status: 'all', situation: 'all' });
const criticalDefaults = () => ({ type: 'all', name: '' });
const budgetsDefaults = () => periodDefaults();
const requestedDefaults = () => ({ ...periodDefaults(), product: 'all', sort: 'amount' });
const movementsDefaults = () => ({ ...periodDefaults(), product: 'all', type: 'all', user: 'all' });

const VIEWS = [
  { key: 'seguimiento', report: 'orders', label: 'Seguimiento de pedidos', hu: 'HU25', adminOnly: false },
  { key: 'stock-critico', report: 'critical-stock', label: 'Stock crítico', hu: 'HU26', adminOnly: false },
  { key: 'presupuestos', report: 'budgets', label: 'Presupuestos por período', hu: 'HU27', adminOnly: true },
  { key: 'productos-solicitados', report: 'requested-products', label: 'Productos solicitados', hu: 'HU28', adminOnly: true },
  { key: 'movimientos', report: 'stock-movements', label: 'Movimientos de stock', hu: 'HU29', adminOnly: false }
];

// ── Piezas compartidas ──

const Field = ({ id, label, children, error }) => (
  <div className="report-field">
    <label htmlFor={id}>{label}</label>
    {children}
    {error && <span className="field-error" role="alert">{error}</span>}
  </div>
);

const PeriodFields = ({ prefix, rep }) => (
  <>
    <Field id={`${prefix}-from`} label="Desde *" error={rep.fieldError?.field === 'from' ? rep.fieldError.message : null}>
      <DateInput id={`${prefix}-from`} label="Desde" invalid={rep.fieldError?.field === 'from'}
        value={rep.draft.from} onChange={(iso) => rep.updateDraft('from', iso)} />
    </Field>
    <Field id={`${prefix}-to`} label="Hasta *" error={rep.fieldError?.field === 'to' ? rep.fieldError.message : null}>
      <DateInput id={`${prefix}-to`} label="Hasta" invalid={rep.fieldError?.field === 'to'}
        value={rep.draft.to} onChange={(iso) => rep.updateDraft('to', iso)} />
    </Field>
  </>
);

// Combinaciones estructuralmente imposibles entre Estado y Situación en HU25
// (aplica igual cualquiera sea el orden en que el usuario seleccione ambos filtros).
const STATUS_LABEL_MAP = Object.fromEntries(STATUS_OPTIONS);
const getIncompatibleOrdersFilter = (status, situation) => {
  if (!status || status === 'all' || !situation || situation === 'all') return null;
  const label = STATUS_LABEL_MAP[status] || status;
  if (situation === 'ready' && status !== 'completado') {
    return `Combinación incompatible: los pedidos en estado «${label}» no pueden figurar como «Listos para entregar» (solo aplica a pedidos Completados sin bloqueos de inventario).`;
  }
  if (situation === 'overdue') {
    if (status === 'completado') {
      return 'Combinación incompatible: un pedido «Completado» con fecha pasada figura como retiro vencido, no como atraso de producción («Atrasados»).';
    }
    if (status === 'entregado' || status === 'cancelado') {
      return `Combinación incompatible: los pedidos en estado «${label}» no se consideran «Atrasados» en producción.`;
    }
  }
  if (situation === 'due_today' && (status === 'entregado' || status === 'cancelado')) {
    return `Combinación incompatible: los pedidos en estado «${label}» no se incluyen en «Vencen hoy».`;
  }
  return null;
};

const FilterActions = ({ rep, consultDisabled = false }) => (
  <div className="report-actions">
    <button type="button" className="btn-primary" onClick={rep.consult} disabled={rep.status === 'loading' || consultDisabled}>
      <Search size={16} /> {rep.status === 'loading' ? 'Consultando...' : 'Consultar'}
    </button>
    <button type="button" className="btn-secondary" onClick={rep.clear} disabled={rep.status === 'loading'}>
      <RotateCcw size={16} /> Limpiar filtros
    </button>
    <button type="button" className="btn-primary btn-pdf" onClick={rep.downloadPdf} disabled={!rep.canDownload}
      title={rep.canDownload ? 'Descargar el resultado completo en PDF' : 'Disponible con una consulta exitosa con resultados'}>
      <FileDown size={16} /> {rep.pdf.loading ? 'Generando PDF...' : 'Descargar PDF'}
    </button>
  </div>
);

// Filtros aplicados, generación, avisos de filtros sin consultar, resumen y aclaraciones
const ResultHeader = ({ rep }) => {
  const { result, status } = rep;
  return (
    <>
      {rep.dirty && (
        <AlertMessage type="info">
          Modificaste filtros sin consultar. El resultado y la descarga corresponden a la última consulta aplicada; presioná «Consultar» para actualizarlos.
        </AlertMessage>
      )}
      {status === 'error' && (
        <div className="alert alert-error report-error" role="alert">
          <AlertTriangle size={18} className="alert-icon" />
          <div className="alert-text">{rep.error}</div>
          <button type="button" className="action-btn" onClick={rep.retry}><RefreshCw size={14} /> Reintentar</button>
        </div>
      )}
      <AlertMessage type="error">{rep.pdf.error}</AlertMessage>
      <AlertMessage type="success">{rep.pdf.notice}</AlertMessage>
      {status === 'success' && result && (
        <div className="report-meta">
          <div className="report-applied">
            <span className="report-meta-title">Consulta aplicada:</span>
            {result.filter_labels.map(f => (
              <span key={f.label} className="report-chip"><strong>{f.label}:</strong> {f.value}</span>
            ))}
          </div>
          <div className="report-generated">
            Generado: {formatIsoDateTime(result.generated_at)} · La descarga se genera con datos actualizados al momento de descargar y puede diferir de esta consulta si hubo cambios.
          </div>
          <div className="report-summary">
            {result.summary_labels.map(s => (
              <div key={s.label} className="report-summary-card">
                <span className="report-summary-label">{s.label}</span>
                <span className="report-summary-value">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

const ResultFooter = ({ rep, itemLabel }) => {
  const { result, status } = rep;
  if (status !== 'success' || !result) return null;
  return (
    <>
      <Pagination
        page={result.pagination.page}
        totalPages={result.pagination.total_pages}
        shown={result.rows.length}
        total={result.total}
        itemLabel={itemLabel}
        onChange={rep.changePage}
      />
      <ul className="report-notes">
        {result.notes.map(n => <li key={n}><Info size={12} /> {n}</li>)}
      </ul>
    </>
  );
};

// Cuerpo de tabla con estados de carga, error y vacío diferenciados
const TableBody = ({ rep, colSpan, renderRow, emptyText }) => {
  if (rep.status === 'loading') {
    return <tbody><tr><td colSpan={colSpan} className="table-empty">Consultando...</td></tr></tbody>;
  }
  if (rep.status === 'error' || !rep.result) {
    return <tbody><tr><td colSpan={colSpan} className="table-empty">Sin resultado: la consulta no se completó.</td></tr></tbody>;
  }
  if (rep.result.rows.length === 0 || rep.result.empty) {
    return (
      <tbody>
        {rep.result.empty && rep.result.rows.length > 0 && rep.result.rows.map(renderRow)}
        <tr><td colSpan={colSpan} className="table-empty">{rep.result.empty_message || emptyText}</td></tr>
      </tbody>
    );
  }
  return <tbody>{rep.result.rows.map(renderRow)}</tbody>;
};

// ── HU25 ──
const OrdersView = ({ options, onViewOrder, initialCustomer }) => {
  const rep = useReport('orders', ordersDefaults, initialCustomer ? { customer: initialCustomer } : null);
  const incompatibility = getIncompatibleOrdersFilter(rep.draft.status, rep.draft.situation);
  return (
    <div className="page-stack">
      <div className="filters-bar report-filters">
        <div className="report-grid">
          <Field id="o-customer" label="Cliente">
            <select id="o-customer" className="form-control" value={rep.draft.customer} onChange={(e) => rep.updateDraft('customer', e.target.value)}>
              <option value="all">Todos los clientes</option>
              {options.customers.map(c => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}{c.is_active === false ? ' (inactivo)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field id="o-status" label="Estado">
            <select id="o-status" className="form-control" value={rep.draft.status} onChange={(e) => rep.updateDraft('status', e.target.value)}>
              {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field id="o-situation" label="Situación">
            <select id="o-situation" className="form-control" value={rep.draft.situation} onChange={(e) => rep.updateDraft('situation', e.target.value)}>
              <option value="all">Todos</option>
              <option value="overdue">Atrasados</option>
              <option value="due_today">Vencen hoy</option>
              <option value="ready">Listos para entregar</option>
            </select>
          </Field>
          <Field id="o-datetype" label="Fecha">
            <select id="o-datetype" className="form-control" value={rep.draft.date_type} onChange={(e) => rep.updateDraft('date_type', e.target.value)}>
              <option value="creation">Registro del pedido</option>
              <option value="delivery">Entrega estimada</option>
            </select>
          </Field>
          <PeriodFields prefix="o" rep={rep} />
        </div>
        {incompatibility && (
          <AlertMessage type="warning">
            {incompatibility} Cambiá uno de los dos filtros para consultar; la última consulta válida y su descarga PDF se conservan intactas.
          </AlertMessage>
        )}
        <FilterActions rep={rep} consultDisabled={Boolean(incompatibility)} />
      </div>
      <ResultHeader rep={rep} />
      <div className="table-card">
        <table className="custom-table table-stack report-table">
          <thead>
            <tr><th>N.º Orden</th><th>Cliente</th><th>Registro</th><th>Entrega</th><th>Estado</th><th>Situación</th><th className="col-right">Ficha</th></tr>
          </thead>
          <TableBody rep={rep} colSpan={7} renderRow={(r) => (
            <tr key={r.id_order}>
              <td className="order-number-cell nowrap">{r.order_number}</td>
              <td data-label="Cliente" className="cell-title">{r.customer_name}</td>
              <td data-label="Registro">{formatIsoDate(r.creation_date)}</td>
              <td data-label="Entrega">{formatIsoDate(r.delivery_date)}</td>
              <td data-label="Estado"><StatusBadge status={r.status} /></td>
              <td data-label="Situación">
                <div className="stock-tags">
                  {r.is_overdue && <span className="stock-tag stock-tag-short">Atrasado {r.days_late} {r.days_late === 1 ? 'día' : 'días'}</span>}
                  {r.is_due_today && <span className="stock-tag stock-tag-review">Vence hoy</span>}
                  {r.is_ready && <span className="stock-tag stock-tag-kept">{r.is_pickup_overdue ? `Listo · retiro vencido ${r.days_late} d` : 'Listo para entregar'}</span>}
                  {r.is_delivery_blocked && <span className="stock-tag stock-tag-short">Entrega bloqueada</span>}
                  {r.has_stock_shortage && <span className="stock-tag stock-tag-short">Faltante de stock</span>}
                  {r.stock_review_required && <span className="stock-tag stock-tag-review">Conciliación pendiente</span>}
                  {r.has_unregistered_stock && !r.stock_review_required && <span className="stock-tag stock-tag-review">Sin afectación registrada</span>}
                  {!r.is_overdue && !r.is_due_today && !r.is_ready && !r.is_delivery_blocked && !r.has_stock_shortage && !r.stock_review_required && !r.has_unregistered_stock && <span className="cell-muted">Sin alertas</span>}
                </div>
              </td>
              <td className="col-right">
                <button type="button" className="btn-action-icon btn-action-view" title={`Ver ficha de ${r.order_number}`} onClick={() => onViewOrder(r.id_order)}>
                  <Eye size={16} />
                </button>
              </td>
            </tr>
          )} />
        </table>
        <ResultFooter rep={rep} itemLabel="pedidos" />
      </div>
    </div>
  );
};

// ── HU26 ──
const CriticalView = () => {
  const rep = useReport('critical-stock', criticalDefaults);
  return (
    <div className="page-stack">
      <div className="filters-bar report-filters">
        <div className="report-grid">
          <Field id="c-type" label="Tipo">
            <select id="c-type" className="form-control" value={rep.draft.type} onChange={(e) => rep.updateDraft('type', e.target.value)}>
              <option value="all">Productos e insumos</option>
              <option value="product">Productos</option>
              <option value="supply">Insumos</option>
            </select>
          </Field>
          <Field id="c-name" label="Nombre" error={rep.fieldError?.field === 'name' ? rep.fieldError.message : null}>
            <input id="c-name" type="text" className="form-control" maxLength={100} placeholder="Contiene..."
              value={rep.draft.name} onChange={(e) => rep.updateDraft('name', e.target.value)} />
          </Field>
        </div>
        <FilterActions rep={rep} />
        <span className="form-hint">Existencias actuales al consultar; no lleva período.</span>
      </div>
      <ResultHeader rep={rep} />
      <div className="table-card">
        <table className="custom-table table-stack report-table">
          <thead>
            <tr><th>Nombre</th><th>Tipo</th><th className="col-right">Actual</th><th className="col-right">Mínimo</th><th className="col-right">Diferencia</th><th>Clasificación</th></tr>
          </thead>
          <TableBody rep={rep} colSpan={6} renderRow={(r) => {
            const cls = CLASSIFICATION[r.classification];
            return (
              <tr key={r.item_key}>
                <td className="cell-title">{r.name}</td>
                <td data-label="Tipo">{r.item_type === 'product' ? 'Producto' : 'Insumo'}</td>
                <td data-label="Actual" className="col-right nowrap">{formatQty(r.current_stock)} {r.unit}</td>
                <td data-label="Mínimo" className="col-right nowrap">{formatQty(r.minimum_stock)} {r.unit}</td>
                <td data-label="Diferencia" className="col-right nowrap">{formatQty(r.difference)} {r.unit}</td>
                <td>
                  <span className={`pill ${cls.className}`}>{cls.text}</span>
                  {r.classification === 'critico' && Number(r.current_stock) === Number(r.minimum_stock) && <span className="cell-muted"> igual al mínimo</span>}
                  {Number(r.pending_commitments) > 0 && <div className="cell-muted">Faltante de pedidos: {formatQty(r.pending_commitments)} {r.unit}</div>}
                </td>
              </tr>
            );
          }} />
        </table>
        <ResultFooter rep={rep} itemLabel="ítems" />
      </div>
    </div>
  );
};

// ── HU27 ──
const BudgetsView = () => {
  const rep = useReport('budgets', budgetsDefaults);
  return (
    <div className="page-stack">
      <div className="filters-bar report-filters">
        <div className="report-grid">
          <PeriodFields prefix="b" rep={rep} />
        </div>
        <FilterActions rep={rep} />
        <span className="form-hint">Fecha utilizada: registro del pedido. Estados actuales al consultar. No representa facturación.</span>
      </div>
      <ResultHeader rep={rep} />
      <div className="table-card">
        <table className="custom-table table-stack report-table">
          <thead><tr><th>Estado</th><th className="col-right">Pedidos</th><th className="col-right">Importe presupuestado</th></tr></thead>
          <TableBody rep={rep} colSpan={3} renderRow={(r) => (
            <tr key={r.status}>
              <td><StatusBadge status={r.status} /></td>
              <td data-label="Pedidos" className="col-right">{r.orders_count}</td>
              <td data-label="Importe presupuestado" className="col-right cell-title nowrap">{formatMoney(r.amount)}</td>
            </tr>
          )} />
        </table>
        <ResultFooter rep={rep} itemLabel="estados" />
      </div>
    </div>
  );
};

// ── HU28 ──
const RequestedView = ({ options }) => {
  const rep = useReport('requested-products', requestedDefaults);
  const mixedUnits = rep.result && rep.applied?.sort === 'quantity' && rep.result.summary.distinct_units > 1;
  return (
    <div className="page-stack">
      <div className="filters-bar report-filters">
        <div className="report-grid">
          <PeriodFields prefix="r" rep={rep} />
          <Field id="r-product" label="Producto">
            <select id="r-product" className="form-control" value={rep.draft.product} onChange={(e) => rep.updateDraft('product', e.target.value)}>
              <option value="all">Todos los productos</option>
              {options.products.map(p => <option key={p.id} value={String(p.id)}>{p.name}{p.is_active ? '' : ' (inactivo)'}</option>)}
            </select>
          </Field>
          <Field id="r-sort" label="Ordenar por">
            <select id="r-sort" className="form-control" value={rep.draft.sort} onChange={(e) => rep.updateDraft('sort', e.target.value)}>
              <option value="amount">Importe presupuestado (mayor primero)</option>
              <option value="quantity">Cantidad solicitada (mayor primero)</option>
            </select>
          </Field>
        </div>
        <FilterActions rep={rep} />
      </div>
      <ResultHeader rep={rep} />
      {mixedUnits && (
        <AlertMessage type="warning">
          El orden por cantidad compara productos con unidades de medida diferentes: las cantidades no son directamente equivalentes.
        </AlertMessage>
      )}
      <div className="table-card">
        <table className="custom-table table-stack report-table">
          <thead><tr><th>Producto</th><th className="col-right">Cantidad solicitada</th><th className="col-right">Pedidos</th><th className="col-right">Importe presupuestado</th></tr></thead>
          <TableBody rep={rep} colSpan={4} renderRow={(r) => (
            <tr key={r.id_product}>
              <td className="cell-title">{r.name}{!r.is_active && <span className="pill pill-inactive" style={{ marginLeft: 6 }}>Inactivo</span>}</td>
              <td data-label="Cantidad" className="col-right nowrap">{formatQty(r.total_quantity)} {r.unit}</td>
              <td data-label="Pedidos" className="col-right">{r.orders_count}</td>
              <td data-label="Importe" className="col-right cell-title nowrap">{formatMoney(r.total_amount)}</td>
            </tr>
          )} />
        </table>
        <ResultFooter rep={rep} itemLabel="productos" />
      </div>
    </div>
  );
};

// ── HU29 ──
const MovementsView = ({ options }) => {
  const rep = useReport('stock-movements', movementsDefaults);
  return (
    <div className="page-stack">
      <div className="filters-bar report-filters">
        <div className="report-grid">
          <PeriodFields prefix="m" rep={rep} />
          <Field id="m-product" label="Producto">
            <select id="m-product" className="form-control" value={rep.draft.product} onChange={(e) => rep.updateDraft('product', e.target.value)}>
              <option value="all">Todos los productos</option>
              {options.products.map(p => <option key={p.id} value={String(p.id)}>{p.name} ({p.unit}){p.is_active ? '' : ' (inactivo)'}</option>)}
            </select>
          </Field>
          <Field id="m-type" label="Tipo">
            <select id="m-type" className="form-control" value={rep.draft.type} onChange={(e) => rep.updateDraft('type', e.target.value)}>
              <option value="all">Todos los tipos</option>
              {MOVEMENT_OPTIONS.map(t => <option key={t} value={t}>{movementLabel(t).text}</option>)}
            </select>
          </Field>
          <Field id="m-user" label="Usuario">
            <select id="m-user" className="form-control" value={rep.draft.user} onChange={(e) => rep.updateDraft('user', e.target.value)}>
              <option value="all">Todos los usuarios</option>
              <option value="none">Sin usuario registrado</option>
              {options.users.map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
            </select>
          </Field>
        </div>
        <FilterActions rep={rep} />
      </div>
      <ResultHeader rep={rep} />
      <div className="table-card">
        <table className="custom-table table-stack report-table">
          <thead>
            <tr><th>Fecha y hora</th><th>Producto</th><th>Tipo</th><th className="col-right">Cantidad</th><th className="col-right">Anterior</th><th className="col-right">Resultante</th><th>Usuario / Orden</th><th>Motivo</th></tr>
          </thead>
          <TableBody rep={rep} colSpan={8} renderRow={(r) => {
            const label = movementLabel(r.movement_type);
            const qty = Number(r.quantity);
            return (
              <tr key={r.id_movement}>
                <td className="nowrap">{formatIsoDateTime(r.created_at)}</td>
                <td data-label="Producto">{r.product_name} <span className="cell-muted">({r.unit}){r.product_active ? '' : ' · inactivo'}</span></td>
                <td data-label="Tipo">
                  <span className={`pill ${label.className}`}>{label.text}</span>
                  {r.legacy && <div className="cell-muted" style={{ fontSize: 11 }}>Anterior a la corrección</div>}
                </td>
                <td data-label="Cantidad" className="col-right nowrap" style={{ fontWeight: 700, color: qty > 0 ? '#34d399' : qty < 0 ? '#f87171' : '#cbd5e1' }}>
                  {formatSignedQty(r.quantity)}
                  {Number(r.allocated_qty) > 0 && <div className="cell-muted" style={{ fontWeight: 500, fontSize: 11 }}>asigna {formatQty(r.allocated_qty)}</div>}
                </td>
                <td data-label="Anterior" className="col-right">{formatQty(r.previous_stock)}</td>
                <td data-label="Resultante" className="col-right">{formatQty(r.new_stock)}</td>
                <td data-label="Usuario / Orden">{r.user_name}<div className="cell-muted">{r.order_number}</div></td>
                <td className="report-reason">{r.reason}</td>
              </tr>
            );
          }} />
        </table>
        <ResultFooter rep={rep} itemLabel="movimientos" />
      </div>
    </div>
  );
};

// ── Página ──
const Informes = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const views = VIEWS.filter(v => !v.adminOnly || isAdmin);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('vista');
  const requestedCustomer = searchParams.get('customer');
  const validCustomerParam = requestedCustomer && /^\d+$/.test(requestedCustomer) ? requestedCustomer : null;
  const active = views.find(v => v.key === requested) || views[0];
  const [options, setOptions] = useState({ customers: [], products: [], users: [] });
  const [optionsError, setOptionsError] = useState('');
  const [viewOrderId, setViewOrderId] = useState(null);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    axios.get('/api/reports/options')
      .then(res => setOptions(res.data))
      .catch(err => setOptionsError(err.response?.data?.error || 'No se pudieron cargar las opciones de filtros.'));
  }, []);

  return (
    <Layout title="Informes" subtitle="Listados e informes de consulta del taller: filtrar, revisar y descargar en PDF">
      <div className="page-stack">
        <AlertMessage type="error" onClose={() => setOptionsError('')}>{optionsError}</AlertMessage>
        <AlertMessage type="error" onClose={() => setDetailError('')}>{detailError}</AlertMessage>
        <nav className="report-tabs" role="tablist" aria-label="Vistas de informes">
          {views.map(v => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={v.key === active.key}
              className={`report-tab ${v.key === active.key ? 'report-tab-active' : ''}`}
              onClick={() => setSearchParams({ vista: v.key })}
            >
              <span>{v.label}</span>
              <small>{v.hu}{v.adminOnly ? ' · Solo Admin' : ''}</small>
            </button>
          ))}
        </nav>

        {active.key === 'seguimiento' && (
          <OrdersView
            key={`seguimiento-${validCustomerParam || 'all'}`}
            options={options}
            onViewOrder={setViewOrderId}
            initialCustomer={validCustomerParam}
          />
        )}
        {active.key === 'stock-critico' && <CriticalView key="stock-critico" />}
        {active.key === 'presupuestos' && isAdmin && <BudgetsView key="presupuestos" />}
        {active.key === 'productos-solicitados' && isAdmin && <RequestedView key="productos-solicitados" options={options} />}
        {active.key === 'movimientos' && <MovementsView key="movimientos" options={options} />}

        {viewOrderId && (
          <OrderDetailModal
            orderId={viewOrderId}
            onClose={() => setViewOrderId(null)}
            onLoadError={(message) => { setViewOrderId(null); setDetailError(message); }}
          />
        )}
      </div>
    </Layout>
  );
};

export default Informes;
