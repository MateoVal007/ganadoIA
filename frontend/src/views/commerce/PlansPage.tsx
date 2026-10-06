import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { persistentSession } from '../../models/session.model';
import type { Plan } from '../../models/commerce.model';
import { metalCardHandlers } from '../../utils/metal-card';
import styles from './Commerce.module.css';

const limitLabels: Record<string, [string, string, string]> = {
  ANIMALS: ['animal', 'animales', 'Animales sin límite'],
  MEMBERS: ['colaborador', 'colaboradores', 'Colaboradores sin límite'],
  RANCHES: ['rancho', 'ranchos', 'Ranchos sin límite'],
  AI_QUERIES: ['consulta IA al mes', 'consultas IA al mes', 'Chat IA sin límite'],
};
const describeLimit = (key: string, value: number) => {
  const label = limitLabels[key];
  if (!label) return `${key}: ${value < 0 ? 'Sin límite' : value}`;
  if (value < 0) return label[2];
  return `${value.toLocaleString('es')} ${value === 1 ? label[0] : label[1]}`;
};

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
            priceUsd: Number(row.priceUsd),
            description: String(row.description ?? ''),
            popular: Boolean(row.popular),
            currency: String(row.currency) as Plan['currency'],
            features: Object.entries((row.limits ?? {}) as Record<string, number>).map(
              ([key, value]) => describeLimit(key, Number(value)),
            ),
          })),
        ),
      )
      .catch(() => setError('No se pudieron cargar los planes. Intenta nuevamente.'));
  }, [country]);
  const choose = (planId: string) => {
    sessionStorage.setItem('selectedPlan', planId);
    const user = persistentSession.user();
    if (persistentSession.token() && user?.onboardingCompleted) {
      void ownerDashboardApi
        .plans(country)
        .then((rows) => {
          const plan = rows.find((row) => String(row.code).toLowerCase() === planId.toLowerCase());
          if (!plan) return setError('El plan seleccionado no está disponible.');
          sessionStorage.setItem('changePlan', JSON.stringify(plan));
          navigate('/cambiar-plan');
        })
        .catch(() => setError('No se pudo preparar la compra. Intenta nuevamente.'));
      return;
    }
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
          Empieza gratis con Básico o adquiere un plan con más capacidad. Los planes de pago se
          renuevan automáticamente.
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
        {plans.map((plan) => (
          <article
            key={plan.id}
            data-plan={plan.id}
            className={`${styles.plan} ${plan.popular ? styles.popular : ''}`}
            {...metalCardHandlers}
          >
            {plan.popular && <span className={styles.badge}>Más popular</span>}
            <h2>{plan.name}</h2>
            <p>{plan.description}</p>
            <div className={styles.price}>
              {plan.id === 'basic'
                ? 'Gratis'
                : new Intl.NumberFormat('es', {
                    style: 'currency',
                    currency: 'USD',
                  }).format(plan.priceUsd ?? plan.price)}
              <small>{plan.id === 'basic' ? 'sin tarjeta ni vencimiento' : 'USD por mes'}</small>
            </div>
            <ul className={styles.features}>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <button className={styles.button} onClick={() => choose(plan.id)}>
              {plan.id === 'basic' ? 'Comenzar gratis' : `Adquirir ${plan.name}`}
            </button>
          </article>
        ))}
      </section>
    </main>
  );
}
