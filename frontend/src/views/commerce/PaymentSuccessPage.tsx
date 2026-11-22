import { registrationFlow } from '../../models/registration-flow.model';
import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { billingApi } from '../../controllers/billing.controller';
import { persistentSession } from '../../models/session.model';
import styles from './Commerce.module.css';

/** Destino al que Stripe devuelve al usuario cuando el banco pidió autenticación externa. */
export function PaymentSuccessPage() {
  const [params] = useSearchParams();
  const redirectStatus = params.get('redirect_status');
  const setupIntentId = params.get('setup_intent') ?? undefined;
  const paymentIntentId = params.get('payment_intent') ?? undefined;
  const [state, setState] = useState<'processing' | 'done' | 'failed'>(
    redirectStatus === 'failed' ? 'failed' : 'processing',
  );

  useEffect(() => {
    if (redirectStatus === 'failed') return;
    if (!setupIntentId && !paymentIntentId) {
      setState('failed');
      return;
    }
    const refresh = persistentSession.token()
      ? billingApi.refresh(setupIntentId, paymentIntentId)
      : Promise.resolve();
    void refresh
      .then((result) => {
        if (!result || (!setupIntentId && !result.active)) {
          setState('failed');
          return;
        }
        registrationFlow.clearChangePlan();
        setState('done');
      })
      .catch(() => setState('failed'));
  }, [redirectStatus, setupIntentId, paymentIntentId]);

  return (
    <main className={`${styles.page} ${styles.success}`}>
      <section className={styles.card}>
        {state === 'processing' && (
          <>
            <div className={styles.spinner} />
            <h1>Confirmando tu pago…</h1>
            <p>No cierres esta pantalla.</p>
          </>
        )}
        {state === 'done' && (
          <>
            <div className={styles.check}>
              <Check aria-hidden="true" />
            </div>
            <h1>{setupIntentId ? '¡Tarjeta registrada!' : '¡Pago completado!'}</h1>
            <p>Tu suscripción de GanadoIA ya está actualizada.</p>
            <Link className={`${styles.button} ${styles.primary}`} to="/propietario/suscripcion">
              Ver mi suscripción
            </Link>
          </>
        )}
        {state === 'failed' && (
          <>
            <h1>No se pudo completar el pago</h1>
            <p>
              No pudimos confirmar la operación. Revisa el estado en Mi Suscripción antes de
              intentar otro pago.
            </p>
            <Link className={`${styles.button} ${styles.primary}`} to="/propietario/suscripcion">
              Volver a mi suscripción
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
