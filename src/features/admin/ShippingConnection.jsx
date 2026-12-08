import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

export function ShippingConnection() {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false);
  async function load() {
    setError('');
    try {
      setData(await api('/admin/shipping/connection'));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function save(e) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form);
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const result = await api('/admin/shipping/connection', {
        method: 'PUT',
        body: {
          user: values.get('user'),
          password: values.get('password'),
          customerId: values.get('customerId'),
          environment: values.get('environment'),
          expectedUpdated: data.updated,
        },
      });
      form.reset();
      setData(result);
      setEditing(false);
      setMessage(
        result.inspection
          ? 'Conexión de demostración guardada. No se contactó a Correo ni se guardaron credenciales reales.'
          : result.environment === 'production'
            ? 'Correo Argentino conectado. La tienda ya puede consultar tarifas reales.'
            : 'Conexión de prueba validada. Para la tienda publicada necesitás las credenciales de producción.',
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function disconnect() {
    if (
      !window.confirm(
        '¿Desconectar Correo Argentino? Se pausarán las cotizaciones de envío. Tus pedidos y seguimientos se conservan.',
      )
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setData(await api('/admin/shipping/connection', { method: 'DELETE' }));
      setEditing(false);
      setMessage('Correo desconectado. Los pedidos y seguimientos se conservan.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="panel shipping-connection">
      <summary>
        Correo Argentino ·{' '}
        {data?.connected
          ? data.inspection
            ? 'Demostración'
            : data.environment === 'production'
              ? 'Conectado'
              : 'Conectado a pruebas'
          : 'Configurar conexión'}
      </summary>
      <p>
        Conectá tu cuenta para calcular el envío según el código postal del comprador, el peso y las
        medidas del paquete. El origen es <strong>{data?.origin || '5881'}</strong>.
      </p>
      <p>
        Esta conexión cotiza el envío. Las etiquetas y el pago del despacho se gestionan en
        MiCorreo.
      </p>
      {!data?.connected && (
        <p>
          Juan puede gestionar la preparación técnica y cargar los datos que entregue Correo. Vanina
          solo deberá confirmar la titularidad de su cuenta si Correo se lo solicita.
        </p>
      )}
      {data?.inspection && (
        <p className="setup-notice">
          Modo inspección: usá los datos de ejemplo. No ingreses claves reales; aquí no se conecta
          con Correo.
        </p>
      )}
      {data && !data.configured && (
        <p className="setup-notice">
          Falta habilitar el cifrado del servidor para guardar la conexión. Tu administrador debe
          completar esta preparación inicial.
        </p>
      )}
      {data?.needsReconnect && (
        <p className="error">
          La configuración guardada necesita revisarse. Volvé a cargar las credenciales.
        </p>
      )}
      {data?.source === 'environment' && (
        <p>Hay datos configurados en el servidor. Podés reemplazarlos desde este formulario.</p>
      )}
      <details>
        <summary>Cómo conseguir los datos de conexión</summary>
        <ol>
          <li>
            <strong>Primero, tu cuenta MiCorreo.</strong> Ingresá a{' '}
            <a href="https://micorreo.correoargentino.com.ar/" target="_blank" rel="noreferrer">
              MiCorreo
            </a>
            . Si todavía no tenés cuenta, registrate y confirmá el email recibido (revisá también
            spam). Completá tu domicilio; el origen configurado en esta tienda es 5881.
          </li>
          <li>
            <strong>Usuario API y contraseña API.</strong> Correo debe entregarte ambos: no copies
            tu email ni la contraseña con la que entrás a MiCorreo. Abrí el{' '}
            <a
              href="https://www.correoargentino.com.ar/MiCorreo/public/contact"
              target="_blank"
              rel="noreferrer"
            >
              formulario oficial de integración
            </a>
            , bajá hasta Formulario de contacto y completá tus datos, email, teléfono y sitio web:{' '}
            https://vaninaalaniz.vercel.app. Indicá que ya sos cliente de MiCorreo si completaste el
            alta, con tu número de cliente. Pedí integración de un desarrollo propio con la API
            MiCorreo y credenciales de producción; Correo deriva la solicitud a un ejecutivo. Si el
            formulario no permite detallar el pedido, explicalo cuando te contacten. No se obtienen
            automáticamente al registrarte.
          </li>
          <li>
            <strong>ID de cliente MiCorreo.</strong> Dentro de MiCorreo abrí Mi Cuenta → Mi Perfil →
            Información de la cuenta → Datos de facturación. También figura arriba a la izquierda
            del panel. Copiá el número completo, incluidos los ceros iniciales. No es tu DNI, CUIT
            ni código postal. Si no aparece, pedí a Correo que confirme tu customerId.
          </li>
          <li>
            <strong>Ambiente de Correo.</strong> Elegí Producción si Correo te entregó credenciales
            productivas. Usá Pruebas solo con credenciales de testing/QA; no habilita los envíos de
            la tienda publicada. Si no te indicaron el ambiente, consultalo antes de conectar.
          </li>
          <li>
            <strong>Completá los cuatro campos y presioná Verificar y conectar.</strong> Copiá
            usuario y clave API exactamente como los entregó Correo, sin agregar espacios.
            Consultaremos una tarifa de ejemplo desde 5881 hacia 1000, sin comprar ni generar
            envíos. Si falla, la conexión anterior se conserva.
          </li>
        </ol>
        <details>
          <summary>Texto para solicitar las credenciales</summary>
          <p>
            Hola, soy Juan, desarrollador de la tienda de Vanina Alaniz:
            https://vaninaalaniz.vercel.app. Necesitamos integrar la API MiCorreo únicamente para
            consultar tarifas de entregas a domicilio desde el código postal 5881, según destino,
            peso y medidas. Vanina gestionará los despachos manualmente; no necesitamos generar
            etiquetas ni pagar envíos desde la web. Solicito los requisitos de alta, credenciales de
            prueba y producción, y cómo asociar el customerId de su cuenta. Puedo ser el contacto
            técnico. Por favor, indiquen qué confirmación debe realizar la titular.
          </p>
          <p className="muted">
            Es un borrador para Juan; no se envía automáticamente. Completá los datos de contacto
            propios y los de la cuenta que Correo solicite.
          </p>
        </details>
        <p>
          Si la validación falla, revisá que usuario y clave sean de API, que los tres datos
          correspondan a tu cuenta y al mismo ambiente. Si sigue fallando, consultá al ejecutivo de
          Correo. La conexión anterior queda guardada.
        </p>
        <p>
          La clave se guarda cifrada y no se vuelve a mostrar. Para reemplazar la conexión, ingresá
          nuevamente los datos.
        </p>
        <p className="muted">
          Guía revisada el 20/10/2026. Fuentes:{' '}
          <a
            href="https://www.correoargentino.com.ar/MiCorreo/public/faqs"
            target="_blank"
            rel="noreferrer"
          >
            ayuda de MiCorreo
          </a>{' '}
          y{' '}
          <a
            href="https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf"
            target="_blank"
            rel="noreferrer"
          >
            manual oficial de la API
          </a>
          .
        </p>
      </details>
      {data?.connected && !editing && (
        <div>
          <p>
            ID de cliente: {data.customerId} ·{' '}
            {data.environment === 'production' ? 'Producción' : 'Pruebas'}
          </p>
          <div className="merch-actions">
            <button className="button secondary" disabled={busy} onClick={() => setEditing(true)}>
              Cambiar conexión
            </button>
            <button className="text-button" disabled={busy} onClick={disconnect}>
              Desconectar Correo
            </button>
          </div>
        </div>
      )}
      {data && (!data.connected || editing) && (
        <form onSubmit={save} className="form-grid" autoComplete="off">
          <label>
            Usuario API de Correo
            <input
              name="user"
              required
              maxLength={200}
              defaultValue={data.inspection ? 'usuario-demo' : ''}
            />
          </label>
          <label>
            Contraseña API de Correo
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              maxLength={500}
              defaultValue={data.inspection ? 'clave-demo' : ''}
            />
          </label>
          <label>
            ID de cliente MiCorreo
            <input
              name="customerId"
              required
              inputMode="numeric"
              pattern="[0-9]{1,30}"
              maxLength={30}
              defaultValue={data.customerId || (data.inspection ? '0000000000' : '')}
            />
          </label>
          <label>
            Ambiente de Correo
            <select
              name="environment"
              defaultValue={
                data.inspection ? 'test' : data.connected ? data.environment : 'production'
              }
            >
              <option value="production">Producción · envíos reales</option>
              <option value="test">Pruebas · no habilita ventas reales</option>
            </select>
          </label>
          <div className="full merch-actions">
            <button className="button primary" disabled={busy || !data.configured}>
              {busy ? 'Verificando…' : 'Verificar y conectar'}
            </button>
            {editing && (
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() => setEditing(false)}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <button className="text-button" disabled={busy} onClick={load}>
        Actualizar conexión
      </button>
    </details>
  );
}
