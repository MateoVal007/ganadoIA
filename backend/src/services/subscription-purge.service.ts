import Stripe from 'stripe';
import { env } from '../config/env.js';
import { subscriptionPurgeModel } from '../models/subscription-purge.model.js';

async function cancelStripeSubscriptions(organizationId: number) {
  if (!env.STRIPE_SECRET_KEY) return;
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);
  const rows = await subscriptionPurgeModel.stripeIds(organizationId);
  for (const row of rows) {
    const subscription = await stripe.subscriptions.retrieve(String(row.id)).catch(() => null);
    if (subscription && !['canceled', 'incomplete_expired'].includes(subscription.status))
      await stripe.subscriptions.cancel(subscription.id).catch(() => undefined);
  }
}

export const subscriptionPurge = {
  trackLapses: subscriptionPurgeModel.trackLapses,

  /** Elimina las organizaciones que siguen sin pagar 30 días después de quedar bloqueadas. */
  async purgeExpired() {
    await this.trackLapses();
    const organizations = await subscriptionPurgeModel.expiredOrganizations();
    for (const organization of organizations) {
      const organizationId = Number(organization.id);
      await cancelStripeSubscriptions(organizationId).catch((error) =>
        console.error(`No se pudo cancelar Stripe de la organización ${organizationId}:`, error),
      );
      try {
        await subscriptionPurgeModel.remove(organizationId, Number(organization.ownerUserId));
        console.log(
          `Organización ${organizationId} (${String(organization.name)}) eliminada por falta de pago.`,
        );
      } catch (error) {
        console.error(`No se pudo eliminar la organización ${organizationId}:`, error);
      }
    }
    return organizations.length;
  },

  dryRun: subscriptionPurgeModel.dryRun,
};
