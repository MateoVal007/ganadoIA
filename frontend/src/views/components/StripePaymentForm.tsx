import { useMemo, useState, type FormEvent } from 'react';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { Appearance } from '@stripe/stripe-js';
import { getStripe } from '../../utils/stripe';
import styles from '../commerce/Commerce.module.css';

const appearance = (): Appearance => {
  const dark = document.documentElement.dataset.theme === 'dark';
  return {
    theme: dark ? 'night' : 'stripe',
    variables: {
      colorPrimary: '#147347',
      colorText: dark ? '#eef1ef' : '#142e25',
      colorBackground: dark ? '#1f2226' : '#ffffff',
      colorDanger: '#c2410c',
      fontFamily: "'Geist Variable', system-ui, sans-serif",
      borderRadius: '12px',
    },
  };
};

interface StripePaymentFormProps {
  clientSecret: string;
  /** setup: guardar la tarjeta sin cobrar · payment: cobrar el periodo ahora. */
  mode: 'setup' | 'payment';
  submitLabel: string;
  onSuccess: (result: { setupIntentId?: string; paymentIntentId?: string }) => Promise<void> | void;
}

function PaymentFields({
  mode,
  submitLabel,
  onSuccess,
}: Omit<StripePaymentFormProps, 'clientSecret'>) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements || loading) return;
    setLoading(true);
    setError('');
    try {
      // Si el banco exige autenticación externa, Stripe vuelve a /pago-completado.
      const confirmParams = { return_url: `${window.location.origin}/pago-completado` };
      const result =
        mode === 'setup'
          ? await stripe.confirmSetup({ elements, confirmParams, redirect: 'if_required' })
          : await stripe.confirmPayment({ elements, confirmParams, redirect: 'if_required' });
      if (result.error) {
        setError(result.error.message ?? 'No se pudo procesar la tarjeta.');
        setLoading(false);
        return;
      }
      const intent =
        'setupIntent' in result
          ? result.setupIntent
          : 'paymentIntent' in result
            ? result.paymentIntent
            : undefined;
      if (intent?.status !== 'succeeded') {
        setError(
          'Stripe todavía está procesando la operación. Revisa Mi Suscripción antes de volver a pagar.',
        );
        return;
      }
      await onSuccess({
        setupIntentId: 'setupIntent' in result ? result.setupIntent.id : undefined,
        paymentIntentId: 'paymentIntent' in result ? result.paymentIntent?.id : undefined,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo confirmar la suscripción.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <PaymentElement
        onReady={() => setReady(true)}
        onLoadError={(event) =>
          setError(event.error.message ?? 'No se pudo cargar el formulario de Stripe.')
        }
        options={{ layout: 'tabs' }}
      />
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      <button
        type="submit"
        className={`${styles.button} ${styles.primary}`}
        disabled={!stripe || !ready || loading}
      >
        {loading ? 'Procesando…' : submitLabel}
      </button>
    </form>
  );
}

export function StripePaymentForm({ clientSecret, ...props }: StripePaymentFormProps) {
  const options = useMemo(
    () => ({ clientSecret, appearance: appearance(), locale: 'es' as const }),
    [clientSecret],
  );
  return (
    <Elements stripe={getStripe()} options={options} key={clientSecret}>
      <PaymentFields {...props} />
    </Elements>
  );
}
