import { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { ClipboardList, AlarmClock, PackageCheck, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatQty, daysFromToday } from '../utils/format';
import { STATUS_FLOW, STATUS_COLORS, statusLabel } from '../utils/orderStatus';

const customerName = (o) => `${o.customer_name || ''} ${o.customer_last_name || ''}`.trim() || 'Sin cliente';

const deliveryText = (value, status, blocked = false) => {
  const days = daysFromToday(value);
  const dayWord = days === -1 ? 'día' : 'días';
  // Un trabajo completado habilitado ya está listo: lo que vence es el retiro, no la producción
  if (days < 0 && status === 'completado' && !blocked) return { text: `Entrega vencida hace ${-days} ${dayWord}`, className: 'pill-warning' };
  if (days < 0 && status === 'completado' && blocked) return { text: `Fecha pasada hace ${-days} ${dayWord}`, className: 'pill-danger' };
  if (days < 0) return { text: `Atrasado ${-days} ${dayWord}`, className: 'pill-danger' };
  if (days === 0) return { text: 'Vence hoy', className: 'pill-warning' };
  if (days === 1) return { text: 'Vence mañana', className: 'pill-warning' };
  return { text: `En ${days} días`, className: 'pill-info' };
};

const blockerReasons = (o) => {
  const reasons = [];
  if (o.has_stock_shortage) reasons.push('Faltante de stock');
  if (o.stock_review_required) reasons.push('Conciliación pendiente');
  if (o.has_unregistered_stock && !o.stock_review_required) reasons.push('Sin afectación registrada');
  return reasons;
};

const OrdersPanel = ({ title, orders, emptyText, warningNotice = '' }) => (
  <div className="table-card dashboard-panel">
    <div className="dashboard-panel-header">
      <h3>{title}</h3>
      <span className="pill pill-inactive">{orders.length}</span>
    </div>
    {warningNotice && (
      <div style={{ padding: '0 16px 12px' }}>
        <AlertMessage type="warning">{warningNotice}</AlertMessage>
      </div>
    )}
    {orders.length === 0 ? (
      <p className="dashboard-empty">{emptyText}</p>
    ) : (
      <table className="custom-table">
        <thead>
          <tr>
            <th>Orden</th>
            <th>Cliente</th>
            <th>Entrega</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {orders.slice(0, 6).map((o) => {
            const reasons = blockerReasons(o);
            const blocked = Boolean(o.is_delivery_blocked || (o.status === 'completado' && reasons.length > 0));
            const delivery = deliveryText(o.delivery_date, o.status, blocked);
            return (
              <tr key={o.id_order}>
                <td className="cell-title nowrap">{o.order_number}</td>
                <td>
                  {customerName(o)}
                  {o.customer_phone && <div className="cell-subtitle">{o.customer_phone}</div>}
                </td>
                <td className="nowrap">
                  {formatDate(o.delivery_date)}
                  <div><span className={`pill ${delivery.className}`} style={{ marginTop: '4px' }}>{delivery.text}</span></div>
                </td>
                <td>
                  <StatusBadge status={o.status} />
                  {reasons.length > 0 && (
                    <div className="stock-tags" style={{ marginTop: '6px' }}>
                      {reasons.map((r) => (
                        <span key={r} className={`stock-tag ${r === 'Faltante de stock' ? 'stock-tag-short' : 'stock-tag-review'}`}>
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    )}
    {orders.length > 6 && <p className="dashboard-more">Y {orders.length - 6} más en Pedidos.</p>}
  </div>
);

const Dashboard = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    axios.get('/api/dashboard/summary')
      .then((res) => setSummary(res.data))
      .catch((err) => {
        console.error(err);
        setError('No se pudo cargar el resumen del taller.');
      });
  }, []);

  const criticalItems = summary
    ? [
        ...summary.critical_supplies.map(s => ({ ...s, kind: 'Insumo', link: '/insumos' })),
        ...summary.critical_products.map(p => ({ ...p, kind: 'Producto', link: '/productos' }))
      ]
    : [];
  const maxStatus = summary ? Math.max(1, ...STATUS_FLOW.map(s => summary.orders_by_status[s] || 0)) : 1;

  const blockedReadyOrders = summary?.blocked_ready_orders || [];

  const cards = summary ? [
    { label: 'Pedidos activos', value: summary.active_orders, icon: ClipboardList, color: '#a5b4fc', bg: 'rgba(99,102,241,0.15)', hint: 'Pendientes a completados' },
    { label: 'Pedidos atrasados', value: summary.overdue_orders.length, icon: AlarmClock, color: '#fca5a5', bg: 'rgba(239,68,68,0.15)', hint: 'Fecha de entrega vencida' },
    {
      label: 'Listos para entregar',
      value: summary.ready_orders.length,
      icon: PackageCheck,
      color: '#86efac',
      bg: 'rgba(34,197,94,0.15)',
      hint: blockedReadyOrders.length > 0
        ? `Habilitados · ${blockedReadyOrders.length} completado(s) bloqueado(s)`
        : 'Completados habilitados para retirar'
    },
    { label: 'Stock crítico', value: criticalItems.length, icon: AlertTriangle, color: '#fcd34d', bg: 'rgba(245,158,11,0.15)', hint: 'Insumos y productos en mínimo o menor' }
  ] : [];

  return (
    <Layout
      title="Dashboard"
      subtitle={`Hola, ${user?.username || ''}. Resumen del taller al ${formatDate(new Date())}.`}
    >
      <div className="page-stack">
        <AlertMessage type="error">{error}</AlertMessage>

        {!summary && !error && <p className="dashboard-empty">Cargando resumen del taller...</p>}

        {summary && (
          <>
            <section className="stats-grid">
              {cards.map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.label} className="stat-card">
                    <div className="stat-icon" style={{ background: card.bg, color: card.color }}>
                      <Icon />
                    </div>
                    <div>
                      <p className="stat-label">{card.label}</p>
                      <p className="stat-value">{card.value}</p>
                      <p className="stat-hint">{card.hint}</p>
                    </div>
                  </div>
                );
              })}
            </section>

            <div className="dashboard-columns">
              <OrdersPanel
                title="Pedidos atrasados"
                orders={summary.overdue_orders}
                emptyText="No hay pedidos atrasados."
              />
              <OrdersPanel
                title={`Entregas de los próximos ${summary.upcoming_days} días`}
                orders={summary.upcoming_orders}
                emptyText="No hay entregas programadas para los próximos días."
              />
            </div>

            <div className="dashboard-columns">
              <div className="table-card dashboard-panel">
                <div className="dashboard-panel-header">
                  <h3>Pedidos por estado</h3>
                  <Link to="/pedidos" className="btn-link">Ver pedidos <ArrowRight size={14} /></Link>
                </div>
                <div className="status-bars">
                  {[...STATUS_FLOW, 'cancelado'].map((status) => {
                    const total = summary.orders_by_status[status] || 0;
                    return (
                      <div key={status} className="status-bar-row">
                        <span className="status-bar-label">{statusLabel(status)}</span>
                        <div className="status-bar-track">
                          <div
                            className="status-bar-fill"
                            style={{ width: `${(total / maxStatus) * 100}%`, background: STATUS_COLORS[status] }}
                          />
                        </div>
                        <span className="status-bar-value">{total}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="table-card dashboard-panel">
                <div className="dashboard-panel-header">
                  <h3>Stock crítico</h3>
                  <span className="pill pill-inactive">{criticalItems.length}</span>
                </div>
                {criticalItems.length === 0 ? (
                  <p className="dashboard-empty">Todo el stock está por encima del mínimo.</p>
                ) : (
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Ítem</th>
                        <th>Tipo</th>
                        <th className="col-right">Stock / Mínimo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {criticalItems.map((item) => (
                        <tr key={`${item.kind}-${item.id}`}>
                          <td className="cell-title">
                            <Link to={item.link} className="dashboard-link">{item.name}</Link>
                          </td>
                          <td><span className={`pill ${item.kind === 'Insumo' ? 'pill-info' : 'pill-admin'}`}>{item.kind}</span></td>
                          <td className="col-right nowrap">
                            <span className={parseFloat(item.current_stock) <= 0 ? 'badge-stock-danger' : 'badge-stock-warning'}>
                              {formatQty(item.current_stock)} / {formatQty(item.minimum_stock)} {item.unit_of_measurement}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {summary.ready_orders.length > 0 && (
              <OrdersPanel
                title="Listos para entregar (avisar al cliente)"
                orders={summary.ready_orders}
                emptyText=""
              />
            )}

            {blockedReadyOrders.length > 0 && (
              <OrdersPanel
                title="Completados con entrega bloqueada"
                orders={blockedReadyOrders}
                emptyText=""
                warningNotice="Estos pedidos están en estado Completado, pero el servidor impide entregarlos hasta cubrir sus faltantes o conciliar el inventario."
              />
            )}
          </>
        )}
      </div>
    </Layout>
  );
};

export default Dashboard;
