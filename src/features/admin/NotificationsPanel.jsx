import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, MailOpen, RefreshCw, Trash2, ArrowUpRight } from 'lucide-react';
import { api, date } from '../../lib/api.js';

export function useInboxCount(enabled) {
  const [unread, setUnread] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const version = ++latest.current;
    try {
      const result = await api('/admin/inbox?summary=true');
      if (version !== latest.current) return;
      setUnread(result.unread);
      setUnavailable(false);
    } catch {
      if (version === latest.current) setUnavailable(true);
    }
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    // Visual refresh: at most 8,640 requests/30 days per continuously visible tab.
    // No requests while hidden; no sub-minute polling or per-second timers.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 300000);
    return () => {
      clearInterval(timer);
      latest.current++;
    };
  }, [enabled, refresh]);
  return { unread, unavailable, refresh };
}

export function NotificationsPanel({ onNavigate, onChange }) {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const version = ++sequence.current;
    setLoading(true);
    setError('');
    try {
      const result = await api('/admin/inbox?' + new URLSearchParams({ filter, page }));
      if (version !== sequence.current) return;
      setData(result);
    } catch (e) {
      if (version === sequence.current) setError(e.message);
    } finally {
      if (version === sequence.current) setLoading(false);
    }
  }, [filter, page]);
  useEffect(() => {
    setData(null);
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 300000);
    return () => {
      clearInterval(timer);
      sequence.current++;
    };
  }, [load]);
  async function action(path, method, body, success) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api('/admin/inbox' + path, { method, body });
      if (success) setMessage(success);
      await Promise.all([load(), onChange()]);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function open(item) {
    if (item.readAt || (await action('/' + item.id, 'PATCH', { read: true })))
      onNavigate(item.target);
  }
  return (
    <section className="admin-content notifications-panel">
      <div className="admin-page-heading">
        <div>
          <span className="eyebrow">LO NUEVO EN TU ESPACIO</span>
          <h1>Notificaciones.</h1>
          <p>Ventas, turnos y cambios de agenda, todos en un lugar.</p>
        </div>
        <button
          className="button secondary"
          disabled={loading || busy}
          onClick={() => {
            void load();
            void onChange();
          }}
        >
          <RefreshCw size={18} /> Actualizar
        </button>
      </div>
      <div className="inbox-toolbar">
        <div className="category-tabs" aria-label="Filtrar avisos">
          {[
            ['all', 'Todos'],
            ['unread', 'Sin leer'],
          ].map(([key, label]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              className={filter === key ? 'selected' : ''}
              onClick={() => {
                setFilter(key);
                setPage(1);
              }}
              disabled={busy}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          className="text-button"
          disabled={busy || !data?.unread}
          onClick={() =>
            action('/read-all', 'POST', {}, 'Todos los avisos quedaron marcados como leídos.')
          }
        >
          <CheckCheck size={18} /> Marcar todos como leídos
        </button>
      </div>
      <p className="muted">
        Los avisos se actualizan cada 5 minutos mientras el panel está visible. También podés
        actualizar ahora.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      {!data && loading && <p role="status">Buscando tus avisos…</p>}
      {data && (
        <>
          <p aria-live="polite">
            <strong>{data.unread}</strong> sin leer · {data.total}{' '}
            {filter === 'unread' ? 'avisos pendientes' : 'avisos'}
          </p>
          {!data.notifications.length ? (
            <div className="panel empty-state">
              <Bell size={40} strokeWidth={1} />
              <h2>{filter === 'unread' ? 'Estás al día.' : 'Todavía no hay avisos.'}</h2>
              <p>Las nuevas ventas y los turnos confirmados aparecerán acá.</p>
            </div>
          ) : (
            <ul className="inbox-list">
              {data.notifications.map((item) => (
                <li key={item.id} className={'panel inbox-card' + (!item.readAt ? ' unread' : '')}>
                  <div className="inbox-card-copy">
                    {!item.readAt && <span className="status-tag">Sin leer</span>}
                    <h2>{item.title}</h2>
                    <p>{item.message}</p>
                    <time dateTime={new Date(item.created).toISOString()} className="muted">
                      {date(item.created)}
                    </time>
                  </div>
                  <div className="inbox-actions">
                    <button className="button primary" disabled={busy} onClick={() => open(item)}>
                      {item.target.type === 'order' ? 'Ver pedido' : 'Ver turno'}{' '}
                      <ArrowUpRight size={18} />
                    </button>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => action('/' + item.id, 'PATCH', { read: !item.readAt })}
                    >
                      <MailOpen size={17} /> {item.readAt ? 'Marcar sin leer' : 'Marcar leído'}
                    </button>
                    <button
                      className="text-button"
                      disabled={busy}
                      aria-label={'Eliminar aviso: ' + item.title}
                      onClick={() =>
                        action(
                          '/' + item.id,
                          'DELETE',
                          undefined,
                          'Aviso eliminado. El pedido o turno se conserva.',
                        )
                      }
                    >
                      <Trash2 size={17} /> Eliminar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data.pages > 1 && (
            <div className="pagination">
              <button
                className="button secondary"
                disabled={busy || loading || data.page <= 1}
                onClick={() => setPage(data.page - 1)}
              >
                Anterior
              </button>
              <span>
                Página {data.page} de {data.pages}
              </span>
              <button
                className="button secondary"
                disabled={busy || loading || data.page >= data.pages}
                onClick={() => setPage(data.page + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
