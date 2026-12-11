import { registrationFlow } from '../../models/registration-flow.model';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { type BillingStatus, billingApi } from '../../controllers/billing.controller';
import { getFormError } from '../../controllers/form-error.controller';
import { date, text, num, translatedText, money } from '../../utils/owner-format';
import { Card, Metrics, Metric, Empty } from './DashboardWidgets';
import styles from './OwnerDashboard.module.css';
import { AlertTriangle, CreditCard, CheckCircle2, CalendarDays } from 'lucide-react';
import type { OwnerData } from '../../models/owner-dashboard.model';
import { planTheme, planThemeStyle } from '../../utils/plan-theme';
import { meterLevel } from '../../utils/owner-format';
import { PlanCard } from '../components/PlanCard';
import { usdPrice, describeLimits } from '../../utils/plan-format';

/** Método de pago, avisos de cobro y acceso al portal de facturación de Stripe. */
function BillingPanel() {
  const navigate = useNavigate();
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    billingApi
      .status()
      .then(setBilling)
      .catch(() => setBilling(null));
  }, []);
  if (!billing?.enabled) return null;
  const openPortal = async () => {
    setOpening(true);
    setError('');
    try {
      window.location.assign((await billingApi.portal()).url);
    } catch (caught) {
      setError(getFormError(caught));
      setOpening(false);
    }
  };
  const warning =
    billing.status === 'past_due'
      ? {
          title: 'No pudimos cobrar tu suscripción',
          body: 'Actualiza tu tarjeta para evitar la suspensión del servicio.',
        }
      : billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod
        ? {
            title: 'Estás usando la prueba gratuita',
            body: `Tu prueba termina el ${date(billing.endDate)}. Desde ese día deberás pagar tu plan para seguir usando GanadoIA; si no pagas en los 30 días siguientes, se eliminarán los datos de tu cuenta.`,
          }
        : billing.cancelAtPeriodEnd
          ? {
              title: 'Tu suscripción no se renovará',
              body: `Seguirás teniendo acceso hasta el ${date(billing.endDate)}.`,
            }
          : null;
  return (
    <Card>
      <h2>Método de pago</h2>
      {warning && (
        <div className={styles.alert}>
          <AlertTriangle size={17} />
          <div>
            <strong>{warning.title}</strong>
            <span>{warning.body}</span>
          </div>
        </div>
      )}
      {error && <p className={styles.muted}>{error}</p>}
      <p className={styles.muted}>
        {billing.card
          ? `Tarjeta ${billing.card.brand.toUpperCase()} terminada en ${billing.card.last4}. Los cobros se realizan en USD.`
          : billing.hasPaymentMethod
            ? 'Método de pago registrado. Los cobros se realizan en USD.'
            : 'Aún no registraste un método de pago.'}
      </p>
      <div className={styles.actions}>
        {billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod && (
          <button type="button" className={styles.primary} onClick={() => navigate('/planes')}>
            <CreditCard size={17} /> Pagar mi plan ahora
          </button>
        )}
        {billing.hasCustomer && (
          <button type="button" onClick={openPortal} disabled={opening}>
            {opening ? 'Abriendo…' : 'Administrar pagos y facturas'}
          </button>
        )}
      </div>
    </Card>
  );
}

export function Suscripcion({
  data,
  plans,
}: {
  data: OwnerData;
  plans: Array<Record<string, unknown>>;
}) {
  const s = data.subscription;
  const navigate = useNavigate();
  const currentLimits = (
    typeof s?.limits === 'string' ? JSON.parse(s.limits) : (s?.limits ?? {})
  ) as Record<string, number>;
  const collaboratorsUsed = Math.max(
    0,
    data.collaborators.filter((c) => text(c.role) !== 'Propietario').length,
  );
  const usages = [
    ['Animales', data.animals.length, currentLimits.ANIMALS],
    ['Colaboradores', collaboratorsUsed, currentLimits.MEMBERS],
    ['Ranchos', data.ranches.length, currentLimits.RANCHES],
  ] as Array<[string, number, number]>;
  const currentTheme = planTheme(
    s?.cardColor as string | null,
    s?.cardMetallic == null ? null : Boolean(s.cardMetallic),
    text(s?.planCode),
  );
  const choosePlan = (plan: Record<string, unknown>) => {
    registrationFlow.saveChangePlan({ ...plan, ranchId: num(data.context?.ranchId) });
    navigate('/cambiar-plan');
  };
  return (
    <>
      {s ? (
        <div
          className={styles.currentPlanSummary}
          data-themed
          data-metal={currentTheme.metallic || undefined}
          style={planThemeStyle(currentTheme)}
        >
          <Metrics>
            <Metric label="PLAN ACTUAL" value={text(s.plan)} Icon={CreditCard} />
            <Metric
              label="ESTADO"
              value={text(s.status) === 'TRIAL' ? 'Prueba gratuita' : translatedText(s.status)}
              Icon={CheckCircle2}
            />
            <Metric
              label={text(s.status) === 'TRIAL' ? 'FIN DE LA PRUEBA' : 'FECHA FINAL'}
              value={date(s.endDate)}
              Icon={CalendarDays}
            />
          </Metrics>
        </div>
      ) : (
        <Card>
          <Empty label="No existe una suscripción activa para la organización." />
        </Card>
      )}
      <BillingPanel />
      {s && (
        <Card>
          <h2>Uso de límites del plan</h2>
          <div className={styles.subscriptionUsage}>
            {usages.map(([label, used, limit]) => (
              <div className={styles.progressRow} key={label}>
                <div>
                  <span>{label}</span>
                  <strong>
                    {used} / {limit < 0 ? 'Sin límite' : limit}
                  </strong>
                </div>
                <div className={styles.track} data-level={meterLevel(used, limit)}>
                  <i
                    style={{
                      width: `${limit < 0 ? Math.min(100, used ? 20 : 0) : limit ? Math.min(100, (used / limit) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <h2>Planes disponibles</h2>
      <div className={styles.planCards}>
        {plans.map((p, index) => {
          const isCurrent =
            text(s?.planCode) === text(p.code).toUpperCase() && text(s?.status) !== 'TRIAL';
          return (
            <PlanCard
              key={text(p.id)}
              index={index}
              code={text(p.code)}
              name={text(p.name)}
              description={text(p.description, '')}
              color={p.cardColor as string | null}
              metallic={p.cardMetallic == null ? null : Boolean(p.cardMetallic)}
              badge={isCurrent ? 'Plan actual' : p.popular ? 'Más popular' : undefined}
              price={usdPrice(p.priceUsd)}
              priceNote={`USD por mes · ≈ ${money(p.price, text(p.currency))} referencial en ${text(p.country)}`}
              features={describeLimits(p.limits)}
            >
              <button type="button" disabled={isCurrent} onClick={() => choosePlan(p)}>
                {isCurrent ? 'Plan actual' : `Adquirir ${text(p.name)}`}
              </button>
            </PlanCard>
          );
        })}
      </div>
    </>
  );
}
