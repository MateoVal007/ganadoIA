import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { StripePaymentForm } from '../../components/StripePaymentForm';
import { billingApi, type BillingPeriod } from '../../controllers/billing.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../auth/form-error';
import styles from './Commerce.module.css';

const usd = (value: unknown) =>
  `US$ ${Number(value).toLocaleString('es', { minimumFractionDigits: 2 })}`;

export function ChangePlanPaymentPage() {
  const navigate = useNavigate();
  const raw = sessionStorage.getItem('changePlan');
  const [period, setPeriod] = useState<BillingPeriod>('MONTHLY');
  const [payment, setPayment] = useState<{
    clientSecret: string;
    mode: 'setup' | 'payment';
    amountUsd?: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [testMode, setTestMode] = useState(false);
  useEffect(() => {
    void billingApi
      .config()
      .then((config) => setTestMode(config.testMode))
      .catch(() => undefined);
  }, []);
  if (!persistentSession.token()) return <Navigate to="/login" replace />;
  if (!raw) return <Navigate to="/propietario/suscripcion" replace />;
  const plan = JSON.parse(raw) as Record<string, unknown>;
  const free = String(plan.code).toLowerCase() === 'basic';
  const limits = (
    typeof plan.limits === 'string' ? JSON.parse(plan.limits) : (plan.limits ?? {})
  ) as Record<string, number>;

  const done = (message: string) => {
    sessionStorage.removeItem('changePlan');
    setPayment(null);
    setSuccess(message);
    setTimeout(() => navigate('/propietario/suscripcion', { replace: true }), 1400);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await billingApi.changePlan(String(plan.code), period);
      if (result.status === 'updated') return done(result.message);
      setPayment({
        clientSecret: result.clientSecret,
        amountUsd: result.amountUsd,
        mode: result.status === 'requires_setup' ? 'setup' : 'payment',
      });
      setSuccess(result.message);
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  };

  const confirmed = async ({
    setupIntentId,
    paymentIntentId,
  }: {
    setupIntentId?: string;
    paymentIntentId?: string;
  }) => {
    const confirmed = await billingApi.refresh(setupIntentId, paymentIntentId);
    if (!confirmed.active || confirmed.planCode?.toLowerCase() !== String(plan.code).toLowerCase())
      throw new Error(
        'El pago todavía no está confirmado. Revisa Mi Suscripción antes de volver a pagar.',
      );
    done(
      payment?.mode === 'setup'
        ? 'Tarjeta registrada y plan actualizado.'
        : 'Pago aprobado. Tu nuevo plan ya está activo.',
    );
  };

  const amount = payment?.amountUsd ?? (period === 'ANNUAL' ? plan.annualPriceUsd : plan.priceUsd);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <h1>{free ? 'Activar Básico gratuito' : `Adquirir el plan ${String(plan.name)}`}</h1>
        <p className={styles.subtitle}>
          {free
            ? 'Sin tarjeta ni cobros automáticos.'
            : 'Pago seguro con tarjeta procesado por Stripe.'}
        </p>
      </header>
      <section className={styles.card}>
        {testMode && !free && (
          <div className={styles.notice}>
            Modo de prueba de Stripe: utiliza una tarjeta de prueba. No se cobra dinero real.
          </div>
        )}
        {error && <div className={styles.error}>{error}</div>}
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
        {payment ? (
          <StripePaymentForm
            clientSecret={payment.clientSecret}
            mode={payment.mode}
            submitLabel={payment.mode === 'setup' ? 'Guardar tarjeta' : `Pagar ${usd(amount)}`}
            onSuccess={confirmed}
          />
        ) : (
          <form className={styles.form} onSubmit={submit}>
            {!free && (
              <label className={styles.field}>
                Periodo
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as BillingPeriod)}
                  disabled={Boolean(success)}
                >
                  <option value="MONTHLY">Mensual · {usd(plan.priceUsd)}</option>
                  <option value="ANNUAL">Anual · {usd(plan.annualPriceUsd)}</option>
                </select>
              </label>
            )}
            <small>
              {free ? (
                'Básico es gratuito. Si tienes un plan pagado, se cancelará inmediatamente; no se reembolsa el período ya pagado.'
              ) : (
                <>
                  El cobro se realiza en dólares (USD). Equivale aprox. a{' '}
                  {Number(period === 'ANNUAL' ? plan.annualPrice : plan.price).toLocaleString()}{' '}
                  {String(plan.currency)}; tu banco aplica el tipo de cambio final. Si ya tienes un
                  plan pagado, Stripe calcula la diferencia proporcional. La suscripción se renueva
                  automáticamente y puedes cancelarla desde Mi Suscripción.
                </>
              )}
            </small>
            <button
              className={`${styles.button} ${styles.primary}`}
              disabled={loading || Boolean(success)}
            >
              {loading ? 'Procesando…' : free ? 'Activar Básico gratis' : 'Continuar al pago'}
            </button>
          </form>
        )}
        <button
          disabled={loading}
          type="button"
          className={styles.button}
          onClick={() => navigate('/propietario/suscripcion')}
        >
          Cancelar
        </button>
      </section>
    </main>
  );
}
