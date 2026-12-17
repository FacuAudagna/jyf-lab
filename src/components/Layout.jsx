import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import '../pages/Dashboard.css';
import logoColor from '../assets/logos/logo-color.png';

const ICONS = {
  dashboard: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
  clientes: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  pedidos: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>,
  insumos: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
  productos: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>,
  disenos: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
  informes: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/></svg>,
  usuarios: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  perfil: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>,
  logout: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
};

const MAIN_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/clientes', label: 'Clientes', icon: 'clientes' },
  { to: '/pedidos', label: 'Pedidos', icon: 'pedidos' },
  { to: '/insumos', label: 'Insumos', icon: 'insumos' },
  { to: '/productos', label: 'Productos', icon: 'productos' },
  { to: '/disenos', label: 'Diseños', icon: 'disenos' },
  { to: '/informes', label: 'Informes', icon: 'informes' }
];

const Layout = ({ title, subtitle, children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [criticalSupplies, setCriticalSupplies] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const fetchCriticalSupplies = async () => {
      try {
        const res = await axios.get('/api/supplies/critical-count');
        setCriticalSupplies(res.data.count);
      } catch {
        setCriticalSupplies(0);
      }
    };

    fetchCriticalSupplies();
    window.addEventListener('supplies:changed', fetchCriticalSupplies);
    return () => window.removeEventListener('supplies:changed', fetchCriticalSupplies);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const roleColor = {
    admin: { bg: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: 'rgba(99,102,241,0.3)' },
    operador: { bg: 'rgba(34,197,94,0.15)', color: '#86efac', border: 'rgba(34,197,94,0.3)' },
  };
  const badge = roleColor[user?.role] || roleColor.operador;

  const renderNavItem = ({ to, label, icon }) => (
    <Link
      key={to}
      to={to}
      title={label}
      onClick={() => setMenuOpen(false)}
      className={`nav-item ${location.pathname === to ? 'active' : ''}`}
    >
      {ICONS[icon]}
      <span className="nav-label">{label}</span>
      {to === '/insumos' && criticalSupplies > 0 && (
        <span
          className="nav-alert-badge"
          title={`${criticalSupplies} insumo(s) en stock crítico: requieren reabastecimiento`}
        >
          {criticalSupplies}
        </span>
      )}
    </Link>
  );

  return (
    <div className={`dashboard-container ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />

      {/* Sidebar */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <img src={logoColor} alt="JYF Logo" className="sidebar-brand-logo" />
          <button type="button" className="sidebar-close" onClick={() => setMenuOpen(false)} title="Cerrar menú">
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Principal</div>
          {MAIN_ITEMS.map(renderNavItem)}
          {user?.role === 'admin' && (
            <>
              <div className="nav-section-label nav-section-spaced">Administración</div>
              {renderNavItem({ to: '/usuarios', label: 'Usuarios', icon: 'usuarios' })}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          {renderNavItem({ to: '/perfil', label: 'Mi Perfil', icon: 'perfil' })}
          <button onClick={handleLogout} className="nav-item logout-btn" title="Cerrar Sesión">
            {ICONS.logout}
            <span className="nav-label">Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="topbar-heading">
            <button type="button" className="menu-toggle" onClick={() => setMenuOpen(true)} title="Abrir menú">
              <Menu size={22} />
              {criticalSupplies > 0 && <span className="menu-toggle-dot" />}
            </button>
            <div>
              <h2 className="topbar-title">{title}</h2>
              {subtitle && <p className="topbar-subtitle">{subtitle}</p>}
            </div>
          </div>
          <Link to="/perfil" className="topbar-user topbar-user-link" title="Ir a Mi Perfil">
            <div className="user-avatar">
              {user?.username?.charAt(0).toUpperCase()}
            </div>
            <div className="topbar-user-info">
              <p className="user-name">{user?.username}</p>
              <span className="user-badge" style={{ background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                {user?.role}
              </span>
            </div>
          </Link>
        </header>

        {children}
      </main>
    </div>
  );
};

export default Layout;
