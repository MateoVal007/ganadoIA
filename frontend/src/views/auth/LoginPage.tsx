import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import { LOGIN_NOTICE_KEY } from '../../infrastructure/api/client';
import { persistentSession } from '../../models/session.model';
import { homeForRole } from '../../models/auth.model';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';
import { getFormError } from './form-error';
import { PasswordInput } from './PasswordInput';

export function LoginPage() {
  const navigate = useNavigate();
  // Aviso que deja la sesión cerrada por una suscripción vencida (colaboradores).
  const [error, setError] = useState(() => {
    const notice = sessionStorage.getItem(LOGIN_NOTICE_KEY) ?? '';
    sessionStorage.removeItem(LOGIN_NOTICE_KEY);
    return notice;
  });
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    // Espacios escritos sin querer: el correo se limpia y no se envían campos vacíos.
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if (!email || !password.trim()) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }
    setLoading(true);
    try {
      const result = await authApi.login(email, password);
      persistentSession.save(result.accessToken, result.user);
      if (result.user.mustChangePassword || !result.user.emailVerified) {
        navigate('/primer-acceso');
      } else if (result.user.role === 'RANCH_OWNER' && !result.user.onboardingCompleted) {
        navigate('/configuracion-inicial');
      } else {
        navigate(homeForRole(result.user));
      }
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <h1>Iniciar sesión</h1>
      <p className={styles.subtitle}>Accede con el correo asociado a tu cuenta.</p>
      {error && <div className={styles.error}>{error}</div>}
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          Correo electrónico
          <input name="email" type="email" required />
        </label>
        <label className={styles.field}>
          Contraseña
          <PasswordInput name="password" autoComplete="current-password" required />
        </label>
        <div className={styles.actions}>
          <Link className={styles.link} to="/recuperar-contrasena">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <button className={styles.button} disabled={loading}>
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
      <p>
        ¿No tienes cuenta?{' '}
        <Link className={styles.link} to="/registro">
          Regístrate
        </Link>
      </p>
    </AuthShell>
  );
}
