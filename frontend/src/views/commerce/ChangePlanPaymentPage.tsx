import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../auth/form-error';
import styles from './Commerce.module.css';

export function ChangePlanPaymentPage() {
  const navigate = useNavigate();
  const raw = sessionStorage.getItem('changePlan');
  const [period, setPeriod] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  if (!persistentSession.token()) return <Navigate to="/login" replace />;
  if (!raw) return <Navigate to="/propietario/suscripcion" replace />;
  const plan = JSON.parse(raw) as Record<string, unknown>;
  const limits = (
    typeof plan.limits === 'string' ? JSON.parse(plan.limits) : (plan.limits ?? {})
  ) as Record<string, number>;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await ownerDashboardApi.changePlan(
        String(plan.code).toUpperCase(),
        period,
        Number(plan.ranchId),
      );
      sessionStorage.removeItem('changePlan');
      setSuccess(result.message);
      setTimeout(() => navigate('/propietario/suscripcion', { replace: true }), 1200);
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  };
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <h1>Cambiar al plan {String(plan.name)}</h1>
        <p className={styles.subtitle}>
          Confirma el pago simulado. No se realizará ningún cobro real.
        </p>
      </header>
      <section className={styles.card}>
        {error && <div className={styles.notice}>{error}</div>}
        {success && <div className={styles.notice}>{success}</div>}
        <h2>Resumen del plan</h2>
        <ul className={styles.features}>
          <li>
            {limits.MEMBERS < 0 ? 'Colaboradores ilimitados' : `${limits.MEMBERS} colaboradores`}
          </li>
          <li>{limits.RANCHES < 0 ? 'Ranchos ilimitados' : `${limits.RANCHES} ranchos`}</li>
          <li>{limits.ANIMALS < 0 ? 'Animales ilimitados' : `${limits.ANIMALS} animales`}</li>
          <li>
            {limits.AI_QUERIES < 0
              ? 'Chat IA ilimitado'
              : `${limits.AI_QUERIES} consultas IA al mes`}
          </li>
        </ul>
        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>
            Periodo
            <select value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
              <option value="MONTHLY">
                Mensual · ${Number(plan.price).toLocaleString()} {String(plan.currency)}
              </option>
              <option value="ANNUAL">
                Anual · ${Number(plan.annualPrice).toLocaleString()} {String(plan.currency)}
              </option>
            </select>
          </label>
          <label className={styles.field}>
            Nombre en la tarjeta
            <input
              defaultValue={`${persistentSession.user()?.firstName} ${persistentSession.user()?.lastName}`}
            />
          </label>
          <label className={styles.field}>
            Número de tarjeta
            <input inputMode="numeric" pattern="[0-9 ]{13,23}" placeholder="0000 0000 0000 0000" />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Vencimiento
              <input pattern="(0[1-9]|1[0-2])/[0-9]{2}" placeholder="MM/AA" />
            </label>
            <label className={styles.field}>
              CVV
              <input inputMode="numeric" pattern="[0-9]{3,4}" placeholder="123" />
            </label>
          </div>
          <button
            className={`${styles.button} ${styles.primary}`}
            disabled={loading || Boolean(success)}
          >
            {loading ? 'Procesando…' : 'Confirmar cambio de plan'}
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={() => navigate('/propietario/suscripcion')}
          >
            Cancelar
          </button>
        </form>
      </section>
    </main>
  );
}
