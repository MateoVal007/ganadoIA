import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';
import { getFormError } from '../../controllers/form-error.controller';
import { PasswordInput } from './PasswordInput';

export function RecoveryPage() {
  const [step, setStep] = useState<'email' | 'code' | 'password' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    try {
      if (step === 'email') {
        const result = await authApi.requestPasswordReset(String(data.get('email')));
        setEmail(String(data.get('email')));
        setMessage(result.message);
        setStep('code');
      } else if (step === 'code') {
        const result = await authApi.verifyPasswordReset(email, code);
        setResetToken(result.resetToken);
        setStep('password');
        setMessage('Identidad confirmada. Define una contraseña nueva.');
      } else if (step === 'password') {
        const password = String(data.get('password'));
        const confirmation = String(data.get('confirmation'));
        if (password !== confirmation) throw new Error('mismatch');
        setMessage((await authApi.resetPassword(resetToken, password)).message);
        setStep('done');
      }
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message === 'mismatch'
          ? 'Las contraseñas no coinciden.'
          : getFormError(caught),
      );
    }
  }

  return (
    <AuthShell>
      <h1>Recuperar contraseña</h1>
      <p className={styles.subtitle}>Validaremos tu identidad antes de permitir el cambio.</p>
      {message && <div className={styles.message}>{message}</div>}
      {error && <div className={styles.error}>{error}</div>}
      {step !== 'done' && (
        <form className={styles.form} onSubmit={submit}>
          {step === 'email' && (
            <label className={styles.field}>
              Correo electrónico
              <input name="email" type="email" required />
            </label>
          )}
          {step === 'code' && (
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
          )}
          {step === 'password' && (
            <>
              <label className={styles.field}>
                Contraseña nueva
                <PasswordInput name="password" autoComplete="new-password" minLength={8} required />
              </label>
              <label className={styles.field}>
                Confirmar contraseña
                <PasswordInput
                  name="confirmation"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
            </>
          )}
          <button type="submit" className={styles.button}>
            Continuar
          </button>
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
