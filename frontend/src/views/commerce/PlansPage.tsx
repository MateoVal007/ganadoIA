import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import type { Plan } from '../../models/commerce.model';
import styles from './Commerce.module.css';

export function PlansPage() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [country, setCountry] = useState('Bolivia');
  const [error, setError] = useState('');
  useEffect(() => {
    ownerDashboardApi
      .plans(country)
      .then((rows) =>
        setPlans(
          rows.map((row) => ({
            id: String(row.code) as Plan['id'],
            name: String(row.name),
            price: Number(row.price),
            description: String(row.description ?? ''),
            popular: Boolean(row.popular),
            currency: String(row.currency) as Plan['currency'],
            features: Object.entries((row.limits ?? {}) as Record<string, number>).map(
              ([key, value]) => `${key}: ${value < 0 ? 'Sin límite' : value}`,
            ),
          })),
        ),
      )
      .catch(() => setError('No se pudieron cargar los planes. Intenta nuevamente.'));
  }, [country]);
  const choose = (planId: string) => {
    sessionStorage.setItem('selectedPlan', planId);
    navigate('/registro');
  };
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <h1>Elige el plan para tu rancho</h1>
        <p className={styles.subtitle}>
          Comienza con 10 días gratis. El pago mostrado durante esta etapa es una simulación.
        </p>
        <Link className={styles.login} to="/login">
          Ya tengo una cuenta
        </Link>
      </header>
      {error && <div className={styles.error}>{error}</div>}
      <label className={styles.field}>
        País del rancho
        <select value={country} onChange={(event) => setCountry(event.target.value)}>
          {['Bolivia', 'Argentina', 'México', 'Chile'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <section className={styles.plans}>
        {plans.map((plan) => (
          <article
            key={plan.id}
            data-plan={plan.id}
            className={`${styles.plan} ${plan.popular ? styles.popular : ''}`}
          >
            {plan.popular && <span className={styles.badge}>Más popular</span>}
            <h2>{plan.name}</h2>
            <p>{plan.description}</p>
            <div className={styles.price}>
              {new Intl.NumberFormat('es', {
                style: 'currency',
                currency: plan.currency ?? 'BOB',
              }).format(plan.price)}{' '}
              <small>{plan.currency}/mes</small>
            </div>
            <ul className={styles.features}>
              {plan.features.map((feature) => (
                <li key={feature}>✓ {feature}</li>
              ))}
            </ul>
            <button className={styles.button} onClick={() => choose(plan.id)}>
              Iniciar prueba gratuita
            </button>
          </article>
        ))}
      </section>
    </main>
  );
}
