import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import { homeForRole, type AuthUser } from '../../models/auth.model';
import { persistentSession } from '../../models/session.model';
import styles from './Auth.module.css';
import { getFormError } from '../../controllers/form-error.controller';
import { PasswordInput } from './PasswordInput';

type PasswordField = 'currentPassword' | 'newPassword' | 'confirmation';

// Las mismas reglas que exige el servidor (backend/src/validators/auth.schemas.ts).
const passwordRules = [
  { label: 'Al menos 8 caracteres', test: (value: string) => value.length >= 8 },
  { label: 'Una letra mayúscula', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'Una letra minúscula', test: (value: string) => /[a-z]/.test(value) },
  { label: 'Un número', test: (value: string) => /\d/.test(value) },
];

function passwordErrors(values: Record<PasswordField, string>): Record<PasswordField, string> {
  const { currentPassword, newPassword, confirmation } = values;
  const failedRule = passwordRules.find((rule) => !rule.test(newPassword));
  return {
    currentPassword: currentPassword
      ? ''
      : 'Escribe la contraseña temporal que te llegó al correo.',
    newPassword: !newPassword
      ? 'Escribe tu contraseña nueva.'
      : failedRule
        ? `Le falta: ${failedRule.label.toLowerCase()}.`
        : newPassword === currentPassword
          ? 'Debe ser distinta a la contraseña temporal.'
          : '',
    confirmation: !confirmation
      ? 'Repite tu contraseña nueva.'
      : confirmation !== newPassword
        ? 'Las contraseñas no coinciden.'
        : '',
  };
}

function storedUser(): AuthUser | null {
  return persistentSession.user();
}

export function FirstAccessPage() {
  const [user, setUser] = useState(storedUser);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  // Segundos que faltan para poder pedir otro código; evita llenar el correo de reenvíos.
  const [resendWait, setResendWait] = useState(0);
  const [passwords, setPasswords] = useState<Record<PasswordField, string>>({
    currentPassword: '',
    newPassword: '',
    confirmation: '',
  });
  const [passwordTouched, setPasswordTouched] = useState<Partial<Record<PasswordField, boolean>>>(
    {},
  );
  const token = persistentSession.token();

  useEffect(() => {
    if (resendWait <= 0) return;
    const timer = setTimeout(() => setResendWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendWait]);

  if (!token || !user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword && user.emailVerified) return <Navigate to="/security" replace />;

  const saveUser = (next: AuthUser) => {
    persistentSession.saveUser(next);
    setUser(next);
  };

  const codeError = !code
    ? 'Escribe el código que te enviamos.'
    : code.length < 6
      ? `Faltan ${6 - code.length} dígito${6 - code.length === 1 ? '' : 's'}: el código tiene 6.`
      : '';

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeTouched(true);
    if (codeError || busy) return;
    setError('');
    setBusy(true);
    try {
      setMessage((await authApi.verifyEmail(user!.email, code)).message);
      saveUser({ ...user!, emailVerified: true });
    } catch (caught) {
      setError(getFormError(caught));
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  const pwErrors = passwordErrors(passwords);
  const pwError = (field: PasswordField) => (passwordTouched[field] ? pwErrors[field] : '');
  const passwordProps = (field: PasswordField) => ({
    name: field,
    value: passwords[field],
    maxLength: 72,
    'aria-invalid': Boolean(pwError(field)),
    'aria-describedby': pwError(field) ? `${field}-error` : undefined,
    onBlur: () => setPasswordTouched((current) => ({ ...current, [field]: true })),
    // Los espacios se descartan: casi siempre se cuelan al copiar la contraseña del correo.
    onChange: (event: { target: { value: string } }) =>
      setPasswords((current) => ({ ...current, [field]: event.target.value.replace(/\s/g, '') })),
  });
  const passwordErrorText = (field: PasswordField) =>
    pwError(field) ? (
      <span id={`${field}-error`} className={styles.fieldError} role="alert">
        {pwError(field)}
      </span>
    ) : null;

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPasswordTouched({ currentPassword: true, newPassword: true, confirmation: true });
    const firstInvalid = (Object.keys(pwErrors) as PasswordField[]).find(
      (field) => pwErrors[field],
    );
    if (firstInvalid) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    const { currentPassword, newPassword } = passwords;
    if (busy) return;
    setBusy(true);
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
      setBusy(false);
    }
  }

  async function resendCode() {
    if (resendWait > 0 || busy) return;
    setError('');
    setBusy(true);
    try {
      setMessage((await authApi.resendEmailVerification(user!.email)).message);
      setCode('');
      setCodeTouched(false);
      setResendWait(60);
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setBusy(false);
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
          <form className={styles.form} onSubmit={verifyEmail} noValidate>
            <label className={styles.field}>
              Código de verificación
              <input
                name="code"
                value={code}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                aria-invalid={codeTouched && Boolean(codeError)}
                aria-describedby={codeTouched && codeError ? 'code-error' : undefined}
                onBlur={() => setCodeTouched(true)}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              {codeTouched && codeError && (
                <span id="code-error" className={styles.fieldError} role="alert">
                  {codeError}
                </span>
              )}
            </label>
            <button type="submit" className={styles.button} disabled={busy}>
              {busy ? 'Verificando…' : 'Verificar correo'}
            </button>
            <button
              className={`${styles.button} ${styles.secondary}`}
              type="button"
              onClick={resendCode}
              disabled={busy || resendWait > 0}
            >
              {resendWait > 0 ? `Reenviar código en ${resendWait} s` : 'Reenviar código'}
            </button>
          </form>
        </>
      ) : (
        <>
          <h2>2. Crea tu contraseña personal</h2>
          <form className={styles.form} onSubmit={changePassword} noValidate>
            <label className={styles.field}>
              Contraseña temporal
              <PasswordInput
                {...passwordProps('currentPassword')}
                autoComplete="current-password"
              />
              {passwordErrorText('currentPassword')}
            </label>
            <label className={styles.field}>
              Contraseña nueva
              <PasswordInput {...passwordProps('newPassword')} autoComplete="new-password" />
              {passwordErrorText('newPassword')}
            </label>
            <ul className={styles.rules} aria-label="Requisitos de la contraseña">
              {passwordRules.map((rule) => {
                const ok = rule.test(passwords.newPassword);
                return (
                  <li key={rule.label} data-ok={ok}>
                    {ok ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <X size={15} aria-hidden="true" />
                    )}
                    {rule.label}
                  </li>
                );
              })}
            </ul>
            <label className={styles.field}>
              Confirmar contraseña nueva
              <PasswordInput {...passwordProps('confirmation')} autoComplete="new-password" />
              {passwordErrorText('confirmation')}
            </label>
            <button type="submit" className={styles.button} disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar y continuar'}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
