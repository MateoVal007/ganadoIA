import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../services/auth/auth';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';
import { getFormError } from './form-error';

export function RegisterPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const targetEmail = String(data.get('email'));
    try {
      const result = await authApi.register({
        firstName: String(data.get('firstName')),
        lastName: String(data.get('lastName')),
        email: targetEmail,
        phone: String(data.get('phone') ?? ''),
        country: String(data.get('country') ?? ''),
      });
      setEmail(targetEmail);
      setMessage(result.message);
      setDone(true);
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  return (
    <AuthShell>
      <h1>{done ? 'Revisa tu correo' : 'Crear cuenta'}</h1>
      <p className={styles.subtitle}>
        {!done
          ? 'Comienza a organizar tu rancho con GanadoIA.'
          : `Enviamos la contraseña temporal y el código de verificación a ${email}.`}
      </p>
      {message && <div className={styles.message}>{message}</div>}
      {error && <div className={styles.error}>{error}</div>}
      {!done ? (
        <form className={styles.form} onSubmit={register}>
          <div className={styles.row}>
            <label className={styles.field}>
              Nombre
              <input name="firstName" required />
            </label>
            <label className={styles.field}>
              Apellido
              <input name="lastName" required />
            </label>
          </div>
          <label className={styles.field}>
            Correo
            <input name="email" type="email" required />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Teléfono
              <input name="phone" />
            </label>
            <label className={styles.field}>
              País
              <input name="country" />
            </label>
          </div>
          <button className={styles.button}>Crear cuenta</button>
        </form>
      ) : (
        <Link className={styles.button} to="/login">
          Ir al inicio de sesión
        </Link>
      )}
      <p>
        <Link className={styles.link} to="/login">
          Volver al inicio de sesión
        </Link>
      </p>
    </AuthShell>
  );
}
