import { useState } from 'react';
import { api } from '../../lib/api.js';

export function OwnerSignup({ onLogin, onBack }) {
  const [email, setEmail] = useState(''),
    [challenge, setChallenge] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function sendCode() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await api('/auth/signup/code', { method: 'POST', body: { email } });
      setChallenge(result.challenge);
      setMessage(result.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function verify(e) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    if (values.get('password') !== values.get('repeat')) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onLogin(
        await api('/auth/signup/verify', {
          method: 'POST',
          body: { email, challenge, code: values.get('code'), password: values.get('password') },
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Creá tu acceso.</h1>
      <p>Solo el correo autorizado de Vanina puede crear la cuenta de administración.</p>
      {!challenge ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
        >
          <label>
            Tu email
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={200}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button className="button primary full-width" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviar código de verificación'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p>
            Código solicitado para <strong>{email}</strong>. Vence en 10 minutos.
          </p>
          <label>
            Código de verificación
            <input
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="[0-9]{6}"
              minLength={6}
              maxLength={6}
              placeholder="6 dígitos"
            />
          </label>
          <label>
            Crear contraseña
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <small>Usá al menos 12 caracteres. Esta será tu contraseña para volver a entrar.</small>
          <label>
            Repetir contraseña
            <input
              name="repeat"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <button className="button primary full-width" disabled={busy}>
            {busy ? 'Verificando…' : 'Verificar y entrar al panel'}
          </button>
          <button type="button" className="text-button" disabled={busy} onClick={sendCode}>
            Pedir otro código
          </button>
          <p className="muted">Al pedir otro código, el anterior deja de funcionar.</p>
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
      <button className="text-button" disabled={busy} onClick={onBack}>
        Volver al inicio de sesión
      </button>
    </>
  );
}
