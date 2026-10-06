import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { billingApi } from '../controllers/billing.controller';

let stripePromise: Promise<Stripe | null> | null = null;
/** Stripe.js se carga una sola vez con la clave pública que entrega el backend. */
export function getStripe() {
  stripePromise ??= billingApi
    .config()
    .then((config) => (config.publishableKey ? loadStripe(config.publishableKey) : null))
    .catch(() => {
      stripePromise = null;
      return null;
    });
  return stripePromise;
}
