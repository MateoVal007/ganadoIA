import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PlanCard } from '../../components/PlanCard';
import { describeLimits, usdPrice } from '../../utils/plan-format';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { persistentSession } from '../../models/session.model';
import styles from './Commerce.module.css';

type PlanRow = Record<string, unknown>;

// El cobro es siempre en USD; el monto en moneda local es solo una referencia aproximada.
const localPrice = (plan: PlanRow) =>
  new Intl.NumberFormat('es', {
    style: 'currency',
    currency: String(plan.currency ?? 'BOB'),
    maximumFractionDigits: 0,
  }).format(Number(plan.price) || 0);

export function PlansPage() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [country, setCountry] = useState('Bolivia');
  const [error, setError] = useState('');
  useEffect(() => {
    ownerDashboardApi
      .plans(country)
      .then(setPlans)
      .catch(() => setError('No se pudieron cargar los planes. Intenta nuevamente.'));
  }, [country]);

  const user = persistentSession.user();
  const subscribed = Boolean(
    persistentSession.token() && user?.role === 'RANCH_OWNER' && user.onboardingCompleted,
  );
  const choose = (plan: PlanRow) => {
    const code = String(plan.code);
    // Un propietario ya registrado paga el plan directamente; uno nuevo empieza la prueba.
    if (subscribed) {
      sessionStorage.setItem('changePlan', JSON.stringify(plan));
      navigate('/cambiar-plan');
      return;
    }
    sessionStorage.setItem('selectedPlan', code);
    sessionStorage.setItem('selectedPlanName', String(plan.name));
    navigate(user ? '/configuracion-inicial' : '/registro');
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} to="/">
          GanadoIA
        </Link>
        <h1>Elige el plan para tu rancho</h1>
        <p className={styles.subtitle}>
          Prueba cualquier plan gratis durante 20 días, sin tarjeta. Los precios y cobros son en
          dólares (USD); el monto en tu moneda es solo referencial.
        </p>
        <div className={styles.toolbar}>
          <label className={`${styles.field} ${styles.countryField}`}>
            País del rancho
            <select value={country} onChange={(event) => setCountry(event.target.value)}>
              {['Bolivia', 'Argentina', 'México', 'Chile'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <Link className={styles.login} to="/login">
            Ya tengo una cuenta
          </Link>
        </div>
      </header>
      {error && <div className={styles.error}>{error}</div>}
      <section className={styles.plans}>
        {plans.map((plan, index) => {
          const trialDays = Number(plan.trialDays ?? 20);
          return (
            <PlanCard
              key={String(plan.code)}
              index={index}
              code={String(plan.code)}
              name={String(plan.name)}
              description={String(plan.description ?? '')}
              color={plan.cardColor as string | null}
              metallic={plan.cardMetallic == null ? null : Boolean(plan.cardMetallic)}
              badge={plan.popular ? 'Más popular' : undefined}
              highlighted={Boolean(plan.popular)}
              price={usdPrice(plan.priceUsd)}
              priceNote={`USD por mes · ≈ ${localPrice(plan)} referencial${
                trialDays > 0 && !subscribed ? ` · ${trialDays} días de prueba gratis` : ''
              }`}
              features={describeLimits(plan.limits)}
            >
              <button type="button" onClick={() => choose(plan)}>
                {subscribed || trialDays === 0
                  ? `Adquirir ${String(plan.name)}`
                  : `Probar ${trialDays} días gratis`}
              </button>
            </PlanCard>
          );
        })}
      </section>
    </main>
  );
}
