import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { authApi } from '../../services/auth/auth';
import styles from './Auth.module.css';
import { getFormError } from './form-error';

export function SecurityPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [debugCode, setDebugCode] = useState('');
  if (!sessionStorage.getItem('accessToken')) return <Navigate to="/login" replace />;

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const form = event.currentTarget;
    const data = new FormData(form);
    const newPassword = String(data.get('newPassword'));
    const confirmation = String(data.get('confirmation'));
    if (newPassword !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    try {
      setMessage(
        (
          await authApi.changePassword(String(data.get('currentPassword')), newPassword)
        ).message,
      );
      form.reset();
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  async function requestCode() {
    setError('');
    setMessage('');
    try {
      const result = await authApi.requestIdentityCode();
      setMessage(
        result.debugCode
          ? `${result.message} Código de desarrollo: ${result.debugCode}`
          : `${result.message} Revisa tu correo electrónico.`,
      );
      setDebugCode('');
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  async function verifyIdentity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    try {
      setMessage((await authApi.verifyIdentity(String(data.get('code')))).message);
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  return (
    <main className={styles.panel}>
      <div className={styles.brand}>GanadoIA · Seguridad</div>
      <h1>Seguridad de la cuenta</h1>
      {message && (
        <div className={styles.message}>
          {message}
          {debugCode && ` Código de desarrollo: ${debugCode}`}
        </div>
      )}
      {error && <div className={styles.error}>{error}</div>}
      <h2>Cambiar contraseña</h2>
      <form className={styles.form} onSubmit={changePassword}>
        <label className={styles.field}>
          Contraseña actual
          <input name="currentPassword" type="password" required />
        </label>
        <label className={styles.field}>
          Contraseña nueva
          <input
            name="newPassword"
            type="password"
            minLength={8}
            aria-describedby="change-password-help"
            required
          />
        </label>
        <small id="change-password-help" className={styles.help}>
          Mínimo 8 caracteres, con mayúscula, minúscula y número.
        </small>
        <label className={styles.field}>
          Confirmar contraseña nueva
          <input name="confirmation" type="password" minLength={8} required />
        </label>
        <button className={styles.button}>Actualizar contraseña</button>
      </form>
      <h2>Verificación de identidad</h2>
      <button className={styles.button} onClick={requestCode}>
        Solicitar código
      </button>
      <form className={styles.form} onSubmit={verifyIdentity}>
        <label className={styles.field}>
          Código
          <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
        </label>
        <button className={styles.button}>Verificar identidad</button>
      </form>
      <p>
        <Link className={styles.link} to="/login" onClick={() => sessionStorage.clear()}>
          Cerrar sesión
        </Link>
      </p>
    </main>
  );
}
