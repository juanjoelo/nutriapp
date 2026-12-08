import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  LogOut,
  ArrowUpRight,
  CreditCard,
  CalendarDays,
  Bell,
} from 'lucide-react';
import { Brand } from '../../components/SiteLayout.jsx';
import { api } from '../../lib/api.js';
import { LoginPanel } from './LoginPanel.jsx';
import { Dashboard } from './Dashboard.jsx';
import { ProductsPanel } from './ProductsPanel.jsx';
import { OrdersPanel } from './OrdersPanel.jsx';
import { MerchandisingPanel } from './MerchandisingPanel.jsx';
import { PaymentsPanel } from './PaymentsPanel.jsx';
import { BookingsPanel } from './BookingsPanel.jsx';
import { NotificationsPanel, useInboxCount } from './NotificationsPanel.jsx';
const tabs = [
  { id: 'resumen', label: 'Mi resumen', icon: LayoutDashboard },
  { id: 'pedidos', label: 'Pedidos y envíos', icon: Package },
  { id: 'productos', label: 'Mis productos', icon: ShoppingBag },
  { id: 'ofertas', label: 'Ofertas y ocasiones', icon: ShoppingBag },
  { id: 'pagos', label: 'Pagos', icon: CreditCard },
  { id: 'turnos', label: 'Turnos', icon: CalendarDays },
  { id: 'notificaciones', label: 'Notificaciones', icon: Bell },
];
export default function AdminPage() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const tab = tabs.some((t) => t.id === params.get('section')) ? params.get('section') : 'resumen';
  const setTab = (section) => setParams({ section });
  const inbox = useInboxCount(Boolean(user));
  useEffect(() => {
    api('/auth/session')
      .then(setUser)
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      })
      .finally(() => setLoading(false));
  }, []);
  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
    } catch (e) {
      setError(e.message);
    }
  }
  if (loading) return <div className="page-message">Abriendo tu espacio…</div>;
  if (!user)
    return (
      <>
        <LoginPanel onLogin={setUser} />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </>
    );
  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Brand />
        <span className="eyebrow">CENTRO DE COMANDO</span>
        <nav aria-label="Administración">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={tab === id ? 'selected' : ''}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
            >
              <Icon size={19} />
              {label}
              {id === 'notificaciones' && inbox.unread > 0 && (
                <span className="inbox-count">{inbox.unread > 99 ? '99+' : inbox.unread}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/tienda">
            Ver mi tienda <ArrowUpRight size={16} />
          </Link>
          {user.inspection ? (
            <Link to="/">Volver al sitio de prueba</Link>
          ) : (
            <button onClick={logout}>
              <LogOut size={17} /> Cerrar sesión
            </button>
          )}
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <span>Tu espacio de gestión</span>
          <button
            className="inbox-bell"
            onClick={() => {
              setTab('notificaciones');
              void inbox.refresh();
            }}
            aria-label={
              'Notificaciones' +
              (inbox.unavailable
                ? ' · no se pudieron actualizar'
                : ' · ' + inbox.unread + ' sin leer')
            }
          >
            <Bell size={23} />
            {inbox.unread > 0 && (
              <span className="inbox-count">{inbox.unread > 99 ? '99+' : inbox.unread}</span>
            )}
            {inbox.unavailable && <span className="muted">Actualizar avisos</span>}
          </button>
          <span className="owner-badge">
            <span>VA</span>Vanina · Administradora
          </span>
        </header>
        {user.inspection && (
          <div className="setup-notice" role="status">
            <strong>Modo inspección · Datos de prueba</strong>
            <p>
              Podés probar el catálogo, los pedidos y los gráficos. Los emails se simulan, no se
              realizan cobros y los cambios se conservan en este entorno local de inspección.
            </p>
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {tab === 'resumen' ? (
          <Dashboard onOrders={() => setTab('pedidos')} onProducts={() => setTab('productos')} />
        ) : tab === 'pedidos' ? (
          <OrdersPanel
            key={params.get('order') || 'all'}
            orderId={params.get('order')}
            onClear={() => setTab('pedidos')}
          />
        ) : tab === 'ofertas' ? (
          <MerchandisingPanel />
        ) : tab === 'pagos' ? (
          <PaymentsPanel />
        ) : tab === 'turnos' ? (
          <BookingsPanel
            key={params.get('appointment') || 'all'}
            appointmentId={params.get('appointment')}
            onClear={() => setTab('turnos')}
          />
        ) : tab === 'notificaciones' ? (
          <NotificationsPanel
            onChange={inbox.refresh}
            onNavigate={(target) =>
              setParams(
                target.type === 'order'
                  ? { section: 'pedidos', order: target.id }
                  : { section: 'turnos', appointment: target.id },
              )
            }
          />
        ) : (
          <ProductsPanel />
        )}
      </div>
    </div>
  );
}
