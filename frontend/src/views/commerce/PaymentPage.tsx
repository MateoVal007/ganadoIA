import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FeedbackToast, type FeedbackNotice } from '../../components/FeedbackToast';
import { authApi } from '../../controllers/auth.controller';
import type { RegisterUserInput } from '../../models/auth.model';
import { getFormError } from '../auth/form-error';
import styles from './Commerce.module.css';

export function PaymentPage() {
  const navigate = useNavigate();
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const finishRegistration = useCallback(() => {
    sessionStorage.removeItem('pendingRegistration');
    navigate('/login', { replace: true });
  }, [navigate]);
  const raw = sessionStorage.getItem('pendingRegistration');
  const planId = sessionStorage.getItem('selectedPlan');
  if (!raw || !planId) return <Navigate to="/planes" replace />;
  const buyer = JSON.parse(raw) as RegisterUserInput;
  const planName = sessionStorage.getItem('selectedPlanName') ?? planId;

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setNotice(null);
    try {
      const result = await authApi.register(buyer);
      setNotice({
        kind: 'success',
        message: result.message || 'Cuenta creada. Revisa tu correo para obtener tus credenciales.',
      });
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <h1>Prueba {planName} gratis</h1>
        <p className={styles.subtitle}>20 días sin cobro · sin tarjeta para comenzar</p>
      </header>
      <section className={styles.card}>
        <p>
          Crea y verifica tu cuenta, configura tu rancho y usa el plan {planName} durante 20 días
          sin pagar. Al terminar la prueba deberás pagar el plan con tarjeta para seguir usando
          GanadoIA; si no lo haces en los 30 días siguientes, se eliminarán los datos de tu cuenta.
        </p>
        <form className={styles.form} onSubmit={pay}>
          <button
            className={`${styles.button} ${styles.primary}`}
            disabled={loading || Boolean(notice)}
          >
            {loading ? 'Creando tu cuenta…' : 'Crear cuenta y continuar'}
          </button>
        </form>
      </section>
      {notice && (
        <FeedbackToast
          notice={notice}
          onClose={notice.kind === 'success' ? finishRegistration : () => setNotice(null)}
        />
      )}
    </main>
  );
}
