import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import { homeForRole, type AuthUser } from '../../models/auth.model';
import { persistentSession } from '../../models/session.model';
import styles from './Auth.module.css';
import { getFormError } from './form-error';
import { PasswordInput } from './PasswordInput';

function storedUser(): AuthUser | null {
  return persistentSession.user();
}

export function FirstAccessPage() {
  const [user, setUser] = useState(storedUser);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const token = persistentSession.token();

  if (!token || !user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword && user.emailVerified) return <Navigate to="/security" replace />;

  const saveUser = (next: AuthUser) => {
    persistentSession.saveUser(next);
    setUser(next);
  };

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      const data = new FormData(event.currentTarget);
      setMessage((await authApi.verifyEmail(user!.email, String(data.get('code')))).message);
      saveUser({ ...user!, emailVerified: true });
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get('currentPassword'));
    const newPassword = String(data.get('newPassword'));
    if (newPassword !== String(data.get('confirmation'))) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    try {
      await authApi.changePassword(currentPassword, newPassword);
      const next = { ...user!, mustChangePassword: false };
      saveUser(next);
      window.location.replace(
        next.role === 'RANCH_OWNER' && !next.onboardingCompleted
          ? '/configuracion-inicial'
          : homeForRole(next),
      );
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  async function resendCode() {
    setError('');
    try {
      setMessage((await authApi.resendEmailVerification(user!.email)).message);
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  return (
    <main className={styles.panel}>
      <div className={styles.brand}>GanadoIA · Primer acceso</div>
      <h1>Protege tu cuenta</h1>
      <p className={styles.subtitle}>Completa estos pasos solamente en tu primer ingreso.</p>
      {message && <div className={styles.message}>{message}</div>}
      {error && <div className={styles.error}>{error}</div>}

      {!user.emailVerified ? (
        <>
          <h2>1. Verifica tu correo</h2>
          <p>Escribe el código de 6 dígitos que enviamos a {user.email}.</p>
          <form className={styles.form} onSubmit={verifyEmail}>
            <label className={styles.field}>
              Código de verificación
              <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
            </label>
            <button className={styles.button}>Verificar correo</button>
            <button
              className={`${styles.button} ${styles.secondary}`}
              type="button"
              onClick={resendCode}
            >
              Reenviar código
            </button>
          </form>
        </>
      ) : (
        <>
          <h2>2. Crea tu contraseña personal</h2>
          <form className={styles.form} onSubmit={changePassword}>
            <label className={styles.field}>
              Contraseña temporal
              <PasswordInput name="currentPassword" autoComplete="current-password" required />
            </label>
            <label className={styles.field}>
              Contraseña nueva
              <PasswordInput
                name="newPassword"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <small className={styles.help}>
              Mínimo 8 caracteres, con mayúscula, minúscula y número.
            </small>
            <label className={styles.field}>
              Confirmar contraseña nueva
              <PasswordInput
                name="confirmation"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <button className={styles.button}>Guardar y continuar</button>
          </form>
        </>
      )}
    </main>
  );
}
