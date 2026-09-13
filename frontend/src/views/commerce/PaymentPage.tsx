import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import type { RegisterUserInput } from '../../models/auth.model';
import { plans } from '../../models/commerce.model';
import { getFormError } from '../auth/form-error';
import styles from './Commerce.module.css';

export function PaymentPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const raw = sessionStorage.getItem('pendingRegistration');
  const planId = sessionStorage.getItem('selectedPlan');
  if (!raw || !planId) return <Navigate to="/planes" replace />;
  const buyer = JSON.parse(raw) as RegisterUserInput;
  const plan = plans.find((item) => item.id === planId);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError('');
    try {
      await authApi.register(buyer);
      sessionStorage.removeItem('pendingRegistration');
      navigate('/pago-completado', { replace: true });
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <h1>Activa tu prueba gratuita</h1>
        <p className={styles.subtitle}>Pago simulado · Plan {plan?.name}</p>
      </header>
      <section className={styles.card}>
        {error && <div className={styles.notice}>{error}</div>}
        <p>
          Los campos son opcionales para esta simulación. Si escribes datos, validaremos su formato.
        </p>
        <form className={styles.form} onSubmit={pay}>
          <label className={styles.field}>
            Nombre en la tarjeta
            <input name="cardName" defaultValue={`${buyer.firstName} ${buyer.lastName}`} />
          </label>
          <label className={styles.field}>
            Número de tarjeta
            <input
              name="cardNumber"
              inputMode="numeric"
              pattern="[0-9 ]{13,23}"
              placeholder="0000 0000 0000 0000"
            />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Vencimiento
              <input name="expiration" pattern="(0[1-9]|1[0-2])/[0-9]{2}" placeholder="MM/AA" />
            </label>
            <label className={styles.field}>
              CVV
              <input name="cvv" inputMode="numeric" pattern="[0-9]{3,4}" placeholder="123" />
            </label>
          </div>
          <label className={styles.field}>
            Código postal
            <input name="postalCode" pattern="[A-Za-z0-9 -]{3,10}" />
          </label>
          <button className={`${styles.button} ${styles.primary}`} disabled={loading}>
            {loading ? 'Procesando…' : 'Simular pago y activar prueba'}
          </button>
        </form>
      </section>
    </main>
  );
}
