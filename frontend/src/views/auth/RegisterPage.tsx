import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';
import { getFormError } from './form-error';

export function RegisterPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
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
    } finally {
      submitting.current = false;
      setLoading(false);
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
              <input name="firstName" minLength={2} maxLength={100} required />
            </label>
            <label className={styles.field}>
              Apellido
              <input name="lastName" minLength={2} maxLength={100} required />
            </label>
          </div>
          <label className={styles.field}>
            Correo
            <input name="email" type="email" required />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Teléfono
              <input
                name="phone"
                type="tel"
                inputMode="tel"
                pattern="[+]?[0-9 -]{7,20}"
                title="Ingresa entre 7 y 20 números; puedes usar +, espacios o guiones."
                required
              />
            </label>
            <label className={styles.field}>
              País
              <input name="country" minLength={2} maxLength={100} required />
            </label>
          </div>
          <button className={styles.button} disabled={loading}>
            {loading ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>
      ) : (
        <Link className={styles.button} to="/login">
          Ir al inicio de sesión
        </Link>
      )}
      {!done && (
        <p>
          <Link className={styles.link} to="/login">
            Volver al inicio de sesión
          </Link>
        </p>
      )}
    </AuthShell>
  );
}
