import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, LogOut, Trash2 } from 'lucide-react';
import { PlanCard } from '../components/PlanCard';
import { describeLimits } from '../../utils/plan-format';
import { StripePaymentForm } from '../components/StripePaymentForm';
import {
  billingApi,
  type BillingPeriod,
  type SubscriptionAccess,
} from '../../controllers/billing.controller';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { authApi } from '../../controllers/auth.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../../controllers/form-error.controller';
import styles from './Commerce.module.css';

type Plan = Record<string, unknown>;

const usd = (value: unknown) =>
  `US$ ${Number(value).toLocaleString('es', { minimumFractionDigits: 2 })}`;
const date = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;
/**
 * Única pantalla disponible para un propietario con la suscripción vencida: renovar el pago
 * o cerrar sesión. No muestra navegación hacia el resto del sistema.
 */
export function ExpiredSubscriptionPage() {
  const navigate = useNavigate();
  const sessionUser = persistentSession.user();
  const isMember = sessionUser?.role !== 'RANCH_OWNER';
  const [access, setAccess] = useState<SubscriptionAccess | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planCode, setPlanCode] = useState('');
  const [period, setPeriod] = useState<BillingPeriod>('MONTHLY');
  const [payment, setPayment] = useState<{ clientSecret: string; amountUsd?: number } | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!persistentSession.token()) return;
    if (isMember) {
      void billingApi
        .access()
        .then((state) => {
          setAccess(state);
          if (!state.locked) {
            const current = persistentSession.user();
            if (current) persistentSession.saveUser({ ...current, subscriptionLocked: false });
            navigate('/propietario/dashboard', { replace: true });
          }
        })
        .catch((caught) => setError(getFormError(caught)));
      return;
    }
    void Promise.all([
      billingApi.access(),
      ownerDashboardApi.plans(persistentSession.user()?.country ?? 'Bolivia'),
      billingApi.config().catch(() => ({ testMode: false })),
    ])
      .then(([state, available, config]) => {
        const paid = available.filter((plan) => Number(plan.priceUsd) > 0);
        setAccess(state);
        setPlans(paid);
        setTestMode(config.testMode);
        setPeriod(state.billingPeriod ?? 'MONTHLY');
        setPlanCode(
          paid.some((plan) => plan.code === state.planCode)
            ? String(state.planCode)
            : String(paid[0]?.code ?? ''),
        );
      })
      .catch((caught) => setError(getFormError(caught)));
  }, [isMember, navigate]);

  const unlock = (message: string) => {
    const user = persistentSession.user();
    if (user) persistentSession.saveUser({ ...user, subscriptionLocked: false });
    setPayment(null);
    setSuccess(message);
    setTimeout(() => navigate('/propietario/dashboard', { replace: true }), 1400);
  };

  const logout = () => {
    authApi.logout();
    navigate('/', { replace: true });
  };

  if (!persistentSession.token()) return <Navigate to="/login" replace />;
  // Ya renovó (por ejemplo, desde otro dispositivo): vuelve al sistema.
  if (access && !access.locked) {
    const user = persistentSession.user();
    if (user?.subscriptionLocked)
      persistentSession.saveUser({ ...user, subscriptionLocked: false });
    return <Navigate to="/propietario/dashboard" replace />;
  }

  const plan = plans.find((item) => item.code === planCode);
  const outstanding = access?.outstandingUsd ?? null;
  const amount =
    payment?.amountUsd ??
    outstanding ??
    (period === 'ANNUAL' ? plan?.annualPriceUsd : plan?.priceUsd);

  const verifyMemberAccess = async () => {
    setLoading(true);
    setError('');
    try {
      const state = await billingApi.access();
      if (state.locked) {
        setError('La suscripción todavía no fue renovada por el propietario.');
        return;
      }
      if (sessionUser) persistentSession.saveUser({ ...sessionUser, subscriptionLocked: false });
      navigate('/propietario/dashboard', { replace: true });
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  };

  if (isMember) {
    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div className={styles.brand}>GanadoIA</div>
          <h1>Acceso temporalmente limitado</h1>
          <p className={styles.subtitle}>
            La suscripción del rancho debe ser renovada por su propietario. Tu sesión permanece
            guardada y podrás continuar cuando el plan vuelva a estar activo.
          </p>
        </header>
        <section className={styles.card}>
          <div className={styles.warning} role="status">
            <AlertTriangle size={18} aria-hidden />
            <span>Contacta al propietario del rancho para renovar la suscripción.</span>
          </div>
          {error && <div className={styles.error}>{error}</div>}
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            onClick={() => void verifyMemberAccess()}
            disabled={loading}
          >
            {loading ? 'Verificando…' : 'Verificar nuevamente'}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.logoutButton}`}
            onClick={logout}
          >
            <LogOut size={16} aria-hidden />
            Cerrar sesión
          </button>
        </section>
      </main>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await billingApi.renew(planCode, period);
      if (result.status === 'updated') {
        const state = await billingApi.access();
        if (!state.locked) return unlock(result.message);
        throw new Error(
          'La renovación todavía no está confirmada. Intenta de nuevo en unos segundos.',
        );
      }
      setPayment({ clientSecret: result.clientSecret, amountUsd: result.amountUsd });
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setLoading(false);
    }
  };

  const confirmed = async ({ paymentIntentId }: { paymentIntentId?: string }) => {
    await billingApi.refresh(undefined, paymentIntentId);
    const state = await billingApi.access();
    if (state.locked)
      throw new Error(
        'El pago todavía no está confirmado. Espera unos segundos e intenta de nuevo.',
      );
    unlock('Pago aprobado. Tu suscripción está activa de nuevo.');
  };

  const expiredOn = date(access?.endDate);
  const deletionOn = date(access?.deletionDate);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <h1>{access?.trialEnded ? 'Tu prueba gratuita terminó' : 'Tu suscripción venció'}</h1>
        <p className={styles.subtitle}>
          Paga tu plan para volver a usar GanadoIA. Mientras tanto, tus ranchos, animales y
          registros siguen guardados y tus colaboradores no pueden ingresar.
        </p>
      </header>
      <section className={styles.card} aria-busy={!access && !error}>
        <div className={styles.warning} role="status">
          <AlertTriangle size={18} aria-hidden />
          <span>
            {access?.trialEnded
              ? `La prueba gratuita del plan ${access.planName ?? ''}`.trim()
              : access?.planName
                ? `El plan ${access.planName}`
                : 'Tu plan'}
            {expiredOn
              ? ` ${access?.trialEnded ? 'terminó' : 'venció'} el ${expiredOn}`
              : ' no tiene un pago vigente'}
            {outstanding ? `. Tienes un cobro pendiente de ${usd(outstanding)}.` : '.'}
          </span>
        </div>
        {deletionOn && (
          <div className={styles.danger} role="alert">
            <Trash2 size={18} aria-hidden />
            <span>
              Si no pagas antes del <strong>{deletionOn}</strong>, se eliminará definitivamente toda
              la información de tu cuenta: ranchos, animales, registros y colaboradores.
            </span>
          </div>
        )}
        {testMode && (
          <div className={styles.notice}>
            Modo de prueba de Stripe: utiliza una tarjeta de prueba. No se cobra dinero real.
          </div>
        )}
        {error && <div className={styles.error}>{error}</div>}
        {success && <div className={styles.notice}>{success}</div>}

        {!access && !error ? (
          <div className={styles.spinner} aria-label="Cargando" />
        ) : (
          <>
            {plan && (
              <div className={styles.planPreview}>
                <PlanCard
                  code={String(plan.code)}
                  name={String(plan.name)}
                  description={String(plan.description ?? '')}
                  color={plan.cardColor as string | null}
                  metallic={plan.cardMetallic == null ? null : Boolean(plan.cardMetallic)}
                  price={usd(amount)}
                  priceNote={
                    outstanding
                      ? 'cobro pendiente'
                      : period === 'ANNUAL'
                        ? 'USD por año'
                        : 'USD por mes'
                  }
                  features={describeLimits(plan.limits)}
                />
              </div>
            )}
            {payment ? (
              <StripePaymentForm
                clientSecret={payment.clientSecret}
                mode="payment"
                submitLabel={`Pagar ${usd(amount)}`}
                onSuccess={confirmed}
              />
            ) : (
              <form className={styles.form} onSubmit={submit}>
                {!outstanding && (
                  <>
                    <label className={styles.field}>
                      Plan
                      <select
                        value={planCode}
                        onChange={(event) => setPlanCode(event.target.value)}
                        disabled={Boolean(success)}
                      >
                        {plans.map((item) => (
                          <option key={String(item.code)} value={String(item.code)}>
                            {String(item.name)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {plan && (
                      <label className={styles.field}>
                        Periodo
                        <select
                          value={period}
                          onChange={(event) => setPeriod(event.target.value as BillingPeriod)}
                          disabled={Boolean(success)}
                        >
                          <option value="MONTHLY">Mensual · {usd(plan.priceUsd)}</option>
                          <option value="ANNUAL">Anual · {usd(plan.annualPriceUsd)}</option>
                        </select>
                      </label>
                    )}
                  </>
                )}
                <small>
                  El cobro se realiza en dólares (USD) con tarjeta, procesado por Stripe. La
                  suscripción se renueva automáticamente y puedes cancelarla desde Mi Suscripción.
                </small>
                <button
                  type="submit"
                  className={`${styles.button} ${styles.primary}`}
                  disabled={loading || Boolean(success) || !planCode}
                >
                  {loading
                    ? 'Procesando…'
                    : outstanding
                      ? `Pagar ${usd(outstanding)}`
                      : 'Continuar al pago'}
                </button>
              </form>
            )}
          </>
        )}
        <button
          type="button"
          className={`${styles.button} ${styles.logoutButton}`}
          onClick={logout}
          disabled={loading}
        >
          <LogOut size={16} aria-hidden />
          Cerrar sesión
        </button>
      </section>
    </main>
  );
}
