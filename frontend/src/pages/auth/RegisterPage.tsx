import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../services/auth/auth';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';
import { getFormError } from './form-error';

export function RegisterPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [debugCode, setDebugCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState<'register' | 'verify'>('register');

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const targetEmail = String(data.get('email'));
    const password = String(data.get('password'));
    const confirmation = String(data.get('confirmation'));
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    try {
      const result = await authApi.register({
        firstName: String(data.get('firstName')),
        lastName: String(data.get('lastName')),
        email: targetEmail,
        phone: String(data.get('phone') ?? ''),
        country: String(data.get('country') ?? ''),
        password,
      });
      setEmail(targetEmail);
      setDebugCode(result.debugCode ?? '');
      setMessage(result.message);
      setStep('verify');
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      setMessage((await authApi.verifyEmail(email, code)).message);
    } catch (caught) {
      setError(getFormError(caught));
    }
  }

  return (
    <AuthShell>
      <h1>{step === 'register' ? 'Crear cuenta' : 'Confirmar correo'}</h1>
      <p className={styles.subtitle}>
        {step === 'register'
          ? 'Comienza a organizar tu rancho con GanadoIA.'
          : `Ingresa el código enviado a ${email}.`}
      </p>
      {message && (
        <div className={styles.message}>
          {message}
          {debugCode && ` Código de desarrollo: ${debugCode}`}
        </div>
      )}
      {error && <div className={styles.error}>{error}</div>}
      {step === 'register' ? (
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
          <label className={styles.field}>
            Contraseña
            <input
              name="password"
              type="password"
              minLength={8}
              aria-describedby="password-help"
              required
            />
          </label>
          <small id="password-help" className={styles.help}>
            Mínimo 8 caracteres, con mayúscula, minúscula y número.
          </small>
          <label className={styles.field}>
            Confirmar contraseña
            <input name="confirmation" type="password" minLength={8} required />
          </label>
          <button className={styles.button}>Crear cuenta</button>
        </form>
      ) : (
        <form className={styles.form} onSubmit={verify}>
          <label className={styles.field}>
            Código de 6 dígitos
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
          <button className={styles.button}>Verificar correo</button>
        </form>
      )}
      <p>
        <Link className={styles.link} to="/login">
          Volver al inicio de sesión
        </Link>
      </p>
    </AuthShell>
  );
}
