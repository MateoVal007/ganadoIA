import { Link, useNavigate } from 'react-router-dom';
import { plans } from '../../models/commerce.model';
import styles from './Commerce.module.css';

export function PlansPage() {
  const navigate = useNavigate();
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
      <section className={styles.plans}>
        {plans.map((plan) => (
          <article key={plan.id} className={`${styles.plan} ${plan.popular ? styles.popular : ''}`}>
            {plan.popular && <span className={styles.badge}>Más popular</span>}
            <h2>{plan.name}</h2>
            <p>{plan.description}</p>
            <div className={styles.price}>
              ${plan.price.toLocaleString()} <small>MXN/mes</small>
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
