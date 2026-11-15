import Stripe from 'stripe';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error-handler.js';
import {
  billingRepository,
  type BillingOrganization,
  type LocalSubscriptionStatus,
} from '../models/billing.model.js';
import { subscriptionAccess } from './subscription-access.service.js';
import { PURGE_AFTER_DAYS } from '../models/billing.model.js';

export type BillingPeriod = 'MONTHLY' | 'ANNUAL';

/** Respuesta común: el frontend confirma con Stripe Elements cuando llega un clientSecret. */
export type BillingIntentResult =
  | { status: 'updated'; message: string }
  | {
      status: 'requires_setup' | 'requires_payment';
      clientSecret: string;
      hostedInvoiceUrl?: string;
      message: string;
      amountUsd?: number;
    };

let client: Stripe | null = null;
const stripe = () => {
  if (!env.STRIPE_SECRET_KEY)
    throw new AppError(503, 'Los pagos con tarjeta todavía no están configurados.');
  client ??= new Stripe(env.STRIPE_SECRET_KEY, { appInfo: { name: 'GanadoIA' } });
  return client;
};

const statusMap: Record<string, LocalSubscriptionStatus> = {
  trialing: 'TRIAL',
  active: 'ACTIVE',
  past_due: 'PAYMENT_FAILED',
  unpaid: 'SUSPENDED',
  paused: 'SUSPENDED',
  incomplete: 'PAYMENT_PENDING',
  incomplete_expired: 'EXPIRED',
  canceled: 'CANCELLED',
};
const LIVE_STATUSES = new Set(['trialing', 'active', 'past_due']);

const fromUnix = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000) : null;
const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === 'string' ? value : (value?.id ?? null);

async function ownerOrganization(userId: number) {
  const organization = await billingRepository.ownerOrganization(userId);
  if (!organization)
    throw new AppError(403, 'Solo el propietario de la organización puede gestionar los pagos.');
  return organization;
}

async function ensureCustomer(organization: BillingOrganization) {
  if (organization.stripeCustomerId) return organization.stripeCustomerId;
  const customer = await stripe().customers.create(
    {
      email: organization.ownerEmail,
      name: organization.name,
      metadata: { organizationId: String(organization.id) },
    },
    { idempotencyKey: `ganadoia-customer-${organization.id}` },
  );
  await billingRepository.setCustomer(organization.id, customer.id);
  return customer.id;
}

type CatalogPlan = {
  code: string;
  name: string;
  description?: string;
  monthlyPrice: number;
  annualPrice: number;
  active?: boolean;
};

const productIdOf = (planCode: string) => `ganadoia_${planCode.toLowerCase()}`;
const isMissing = (error: unknown) =>
  error instanceof Stripe.errors.StripeInvalidRequestError && error.statusCode === 404;

/** Producto del plan en Stripe, con el nombre y la descripción que tiene en el panel. */
async function ensureProduct(plan: CatalogPlan) {
  const id = productIdOf(plan.code);
  const fields = {
    name: `GanadoIA ${plan.name}`,
    active: plan.active ?? true,
    metadata: { planCode: plan.code },
  };
  try {
    await stripe().products.retrieve(id);
  } catch (error) {
    if (!isMissing(error)) throw error;
    return stripe().products.create({
      id,
      ...fields,
      ...(plan.description ? { description: plan.description } : {}),
    });
  }
  return stripe().products.update(id, {
    ...fields,
    ...(plan.description !== undefined ? { description: plan.description } : {}),
  });
}

async function archiveProduct(planCode: string) {
  await stripe()
    .products.update(productIdOf(planCode), { active: false })
    .catch((error: unknown) => {
      if (!isMissing(error)) throw error;
    });
}

/**
 * Los precios viven en la tabla plans (USD). Cada combinación plan/periodo/monto tiene un Price
 * en Stripe identificado por lookup_key, así un cambio de precio en el panel crea uno nuevo solo.
 */
async function ensurePrice(plan: CatalogPlan, period: BillingPeriod) {
  const amount = Math.round((period === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice) * 100);
  if (amount <= 0) throw new AppError(409, 'El plan seleccionado no tiene un precio válido.');
  const lookupKey = `ganadoia_${plan.code.toLowerCase()}_${period.toLowerCase()}_${amount}`;
  const [existing] = (await stripe().prices.list({ lookup_keys: [lookupKey], limit: 1 })).data;
  if (existing?.active) return existing;
  // Volver a un monto anterior reactiva su Price archivado en lugar de crear otro.
  if (existing) return stripe().prices.update(existing.id, { active: true });

  await ensureProduct(plan);
  return stripe().prices.create(
    {
      product: productIdOf(plan.code),
      currency: 'usd',
      unit_amount: amount,
      recurring: { interval: period === 'ANNUAL' ? 'year' : 'month' },
      lookup_key: lookupKey,
      metadata: { planCode: plan.code, billingPeriod: period },
    },
    { idempotencyKey: `ganadoia-price-${lookupKey}` },
  );
}

async function planPrice(planCode: string, period: BillingPeriod) {
  const plan = await billingRepository.planByCode(planCode);
  if (!plan) throw new AppError(404, 'El plan seleccionado no está disponible.');
  return ensurePrice(plan, period);
}

/**
 * Deja el producto del plan igual que en el panel: nombre, descripción, precio mensual y anual.
 * Los precios anteriores se archivan para que nadie más los compre; las suscripciones que ya
 * los usan siguen cobrándose igual hasta que el cliente cambie de plan.
 */
async function syncCatalogPlan(plan: CatalogPlan) {
  if (!plan.active) return archiveProduct(plan.code);
  const product = await ensureProduct(plan);
  const monthly = await ensurePrice(plan, 'MONTHLY');
  const current = [monthly, await ensurePrice(plan, 'ANNUAL')];
  // Stripe no permite archivar el precio predeterminado, así que primero se cambia.
  await stripe().products.update(product.id, { default_price: monthly.id });
  for await (const price of stripe().prices.list({
    product: product.id,
    active: true,
    limit: 100,
  })) {
    if (!current.some((item) => item.id === price.id))
      await stripe().prices.update(price.id, { active: false });
  }
}

async function syncSubscription(subscription: Stripe.Subscription) {
  const customerId = idOf(subscription.customer);
  const organizationId =
    (customerId && (await billingRepository.organizationIdByCustomer(customerId))) ||
    Number(subscription.metadata.organizationId) ||
    null;
  if (!organizationId) return null;
  const item = subscription.items.data[0];
  const planCode = item?.price.metadata.planCode;
  if (!item || !planCode) return null;

  const trialing = subscription.status === 'trialing';
  const periodEnd = fromUnix(trialing ? subscription.trial_end : item.current_period_end);
  const cancelAtPeriodEnd = subscription.cancel_at_period_end || Boolean(subscription.cancel_at);
  const localId = await billingRepository.upsertStripeSubscription({
    organizationId,
    stripeSubscriptionId: subscription.id,
    planCode,
    billingPeriod: trialing
      ? 'TRIAL'
      : item.price.recurring?.interval === 'year'
        ? 'ANNUAL'
        : 'MONTHLY',
    startDate: fromUnix(subscription.start_date) ?? new Date(),
    endDate: periodEnd ?? new Date(),
    nextBillingDate: cancelAtPeriodEnd ? null : periodEnd,
    agreedPrice: (item.price.unit_amount ?? 0) / 100,
    status: statusMap[subscription.status] ?? 'PAYMENT_PENDING',
    cancelAtPeriodEnd,
    cancelledAt: fromUnix(subscription.canceled_at),
  });
  // Sin planes gratuitos: una suscripción cancelada deja la organización bloqueada hasta pagar.
  return localId;
}

async function recordInvoice(invoice: Stripe.Invoice, outcome: 'APPROVED' | 'REJECTED') {
  const stripeSubscriptionId = idOf(invoice.parent?.subscription_details?.subscription);
  if (!stripeSubscriptionId) return;
  // Las facturas en 0 (inicio de una prueba) no son cobros.
  const amount = outcome === 'APPROVED' ? invoice.amount_paid : invoice.amount_due;
  if (amount <= 0) return;
  const subscription = await stripe().subscriptions.retrieve(stripeSubscriptionId);
  await syncSubscription(subscription);
  const local = await billingRepository.subscriptionIdByStripeId(stripeSubscriptionId);
  if (!local) return;
  await billingRepository.recordPayment({
    subscriptionId: local.id,
    organizationId: local.organizationId,
    invoiceId: invoice.id ?? `${stripeSubscriptionId}-${invoice.created}`,
    amount: amount / 100,
    currency: invoice.currency.toUpperCase(),
    paidAt: fromUnix(invoice.status_transitions.paid_at),
    status: outcome,
    failureReason: outcome === 'REJECTED' ? 'El banco rechazó el cobro de la suscripción.' : null,
    isSimulation: !invoice.livemode,
  });
}

/** Usa la tarjeta recién guardada como método predeterminado del cliente y su suscripción. */
async function applySetupIntent(setupIntent: Stripe.SetupIntent) {
  const customerId = idOf(setupIntent.customer);
  const paymentMethodId = idOf(setupIntent.payment_method);
  if (setupIntent.status !== 'succeeded' || !customerId || !paymentMethodId) return;
  await stripe().customers.update(customerId, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });
  const subscriptions = await stripe().subscriptions.list({ customer: customerId, limit: 10 });
  for (const subscription of subscriptions.data) {
    if (!LIVE_STATUSES.has(subscription.status)) continue;
    const updated = await stripe().subscriptions.update(subscription.id, {
      default_payment_method: paymentMethodId,
    });
    await syncSubscription(updated);
  }
}

async function liveStripeSubscription(organizationId: number) {
  for (const id of await billingRepository.stripeSubscriptionIds(organizationId)) {
    const subscription = await stripe().subscriptions.retrieve(id, {
      expand: ['default_payment_method'],
    });
    if (LIVE_STATUSES.has(subscription.status)) return subscription;
    if (subscription.status === 'incomplete') await stripe().subscriptions.cancel(subscription.id);
    await syncSubscription(subscription);
  }
  return null;
}

async function hasPaymentMethod(subscription: Stripe.Subscription) {
  if (subscription.default_payment_method) return true;
  const customer = await stripe().customers.retrieve(idOf(subscription.customer) ?? '');
  return !customer.deleted && Boolean(customer.invoice_settings.default_payment_method);
}

let portalConfigurationId: string | undefined;
async function portalConfiguration() {
  if (portalConfigurationId) return portalConfigurationId;
  const configurations = await stripe().billingPortal.configurations.list({
    active: true,
    limit: 20,
  });
  const existing =
    configurations.data.find((item) => item.metadata?.app === 'ganadoia') ??
    configurations.data.find((item) => item.is_default);
  portalConfigurationId =
    existing?.id ??
    (
      await stripe().billingPortal.configurations.create({
        business_profile: { headline: 'GanadoIA · Administra tu suscripción' },
        features: {
          payment_method_update: { enabled: true },
          invoice_history: { enabled: true },
          customer_update: { enabled: true, allowed_updates: ['email', 'name', 'address'] },
          subscription_cancel: { enabled: true, mode: 'at_period_end' },
        },
        metadata: { app: 'ganadoia' },
      })
    ).id;
  return portalConfigurationId;
}

function paymentResult(subscription: Stripe.Subscription): BillingIntentResult {
  const invoice = subscription.latest_invoice;
  const clientSecret =
    typeof invoice === 'object' ? invoice?.confirmation_secret?.client_secret : null;
  if (!clientSecret) throw new AppError(502, 'Stripe no devolvió el formulario de pago.');
  return {
    status: 'requires_payment',
    clientSecret,
    hostedInvoiceUrl:
      typeof invoice === 'object' && invoice
        ? (invoice.hosted_invoice_url ?? undefined)
        : undefined,
    amountUsd: typeof invoice === 'object' && invoice ? invoice.amount_remaining / 100 : undefined,
    message:
      'Completa el pago para activar tu plan. La suscripción se renueva automáticamente; puedes cancelarla en Mi Suscripción.',
  };
}

/** Factura abierta de una suscripción de Stripe cuyo cobro de renovación falló. */
async function outstandingInvoice(organizationId: number) {
  const lapsed = await billingRepository.latestLapsed(organizationId);
  if (!lapsed?.stripeSubscriptionId) return null;
  const subscription = await stripe().subscriptions.retrieve(lapsed.stripeSubscriptionId, {
    expand: ['latest_invoice.confirmation_secret'],
  });
  const invoice = subscription.latest_invoice;
  if (
    !['past_due', 'unpaid'].includes(subscription.status) ||
    typeof invoice !== 'object' ||
    !invoice ||
    invoice.status !== 'open' ||
    invoice.amount_remaining <= 0
  )
    return null;
  return { subscription, invoice };
}

export const billingService = {
  config() {
    return {
      enabled: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PUBLISHABLE_KEY),
      publishableKey: env.STRIPE_PUBLISHABLE_KEY ?? null,
      testMode: env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ?? false,
    };
  },

  /**
   * Refleja en el catálogo de Stripe un plan que se creó, editó, archivó o eliminó en el panel.
   * Si cambió el código, el producto anterior se archiva. Devuelve false si Stripe no está configurado.
   */
  async syncPlan(planId: number, previousCode?: string | null) {
    if (!env.STRIPE_SECRET_KEY) return false;
    const [plan] = await billingRepository.catalogPlans(planId);
    if (previousCode && previousCode !== plan?.code) await archiveProduct(previousCode);
    if (plan) await syncCatalogPlan(plan);
    return true;
  },

  /** Al arrancar el servidor: los planes que ya existían también aparecen en Stripe. */
  async syncAllPlans() {
    if (!env.STRIPE_SECRET_KEY) return;
    for (const plan of await billingRepository.catalogPlans()) await syncCatalogPlan(plan);
  },

  /** Estado de cobro que ve el propietario: método de pago guardado y renovación. */
  async status(userId: number) {
    if (!this.config().enabled) return { enabled: false };
    const organization = await ownerOrganization(userId);
    const current = await billingRepository.currentSubscription(organization.id);
    const subscription = current?.stripeSubscriptionId
      ? await stripe().subscriptions.retrieve(current.stripeSubscriptionId, {
          expand: ['default_payment_method'],
        })
      : null;
    const method =
      subscription && typeof subscription.default_payment_method === 'object'
        ? subscription.default_payment_method
        : null;
    return {
      enabled: true,
      planCode: current?.planCode ?? null,
      localStatus: current?.status ?? null,
      endDate: current?.endDate ?? null,
      managedByStripe: Boolean(subscription),
      status: subscription?.status ?? null,
      cancelAtPeriodEnd: subscription
        ? subscription.cancel_at_period_end || Boolean(subscription.cancel_at)
        : false,
      hasPaymentMethod: subscription ? await hasPaymentMethod(subscription) : false,
      card: method?.card ? { brand: method.card.brand, last4: method.card.last4 } : null,
      hasCustomer: Boolean(organization.stripeCustomerId),
    };
  },

  /** Qué ve el propietario con la suscripción vencida: el plan a renovar y si hay deuda en Stripe. */
  async access(userId: number) {
    const state = await subscriptionAccess.state(userId);
    if (state.memberLocked) return { locked: true, memberLocked: true };
    const organization = state.ownedOrganization;
    if (!state.ownerLocked || !organization) return { locked: false };
    const lapsed = await billingRepository.latestLapsed(organization.organizationId);
    const lapsedAt =
      organization.paymentLapsedAt ??
      (await billingRepository.markLapsed(organization.organizationId));
    const deletionDate = new Date(lapsedAt.getTime() + PURGE_AFTER_DAYS * 86_400_000);
    const paymentsEnabled = this.config().enabled;
    const pending = paymentsEnabled
      ? await outstandingInvoice(organization.organizationId).catch(() => null)
      : null;
    return {
      locked: true,
      organizationName: organization.organizationName,
      planCode: lapsed?.planCode ?? null,
      planName: lapsed?.planName ?? null,
      status: lapsed?.status ?? null,
      endDate: lapsed?.endDate ?? null,
      billingPeriod: lapsed?.billingPeriod === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY',
      trialEnded: lapsed?.billingPeriod === 'TRIAL',
      deletionDate,
      outstandingUsd: pending ? pending.invoice.amount_remaining / 100 : null,
      paymentsEnabled,
    };
  },

  /** Web: paga la factura pendiente si Stripe la tiene; si no, contrata de nuevo el plan elegido. */
  async renew(
    userId: number,
    planCode: string,
    period: BillingPeriod,
  ): Promise<BillingIntentResult> {
    const organization = await ownerOrganization(userId);
    const pending = await outstandingInvoice(organization.id);
    if (pending)
      return {
        ...paymentResult(pending.subscription),
        message: 'Paga la renovación pendiente para reactivar tu plan.',
      };
    return this.changePlan(userId, planCode, period);
  },

  /** Móvil: devuelve una página de pago alojada por Stripe para abrir en el navegador. */
  async renewLink(userId: number, planCode: string, period: BillingPeriod, returnUrl: string) {
    const organization = await ownerOrganization(userId);
    const pending = await outstandingInvoice(organization.id);
    if (pending?.invoice.hosted_invoice_url) return { url: pending.invoice.hosted_invoice_url };
    const customerId = await ensureCustomer(organization);
    const price = await planPrice(planCode, period);
    const session = await stripe().checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: price.id, quantity: 1 }],
      subscription_data: { metadata: { organizationId: String(organization.id) } },
      locale: 'es',
      success_url: `${returnUrl}?estado=pagado`,
      cancel_url: `${returnUrl}?estado=cancelado`,
    });
    if (!session.url) throw new AppError(502, 'Stripe no devolvió el enlace de pago.');
    return { url: session.url };
  },

  /** Móvil: paga la misma factura del cambio web, sin crear otra suscripción. */
  async changePlanLink(userId: number, planCode: string, period: BillingPeriod) {
    const result = await this.changePlan(userId, planCode, period);
    if (result.status === 'updated') return result;
    if (!result.hostedInvoiceUrl)
      throw new AppError(502, 'Stripe no devolvió el enlace de pago. Intenta nuevamente.');
    return {
      status: 'requires_payment' as const,
      url: result.hostedInvoiceUrl,
      message: result.message,
    };
  },

  /** Compatibilidad con enlaces antiguos: los planes de pago se compran sin prueba. */
  async startTrial(userId: number, period: BillingPeriod): Promise<BillingIntentResult> {
    const organization = await ownerOrganization(userId);
    const current = await billingRepository.currentSubscription(organization.id);
    return this.changePlan(userId, current?.planCode ?? 'BASIC', period);
  },

  async changePlan(
    userId: number,
    planCode: string,
    period: BillingPeriod,
  ): Promise<BillingIntentResult> {
    const organization = await ownerOrganization(userId);
    const customerId = await ensureCustomer(organization);
    const price = await planPrice(planCode, period);
    const subscriptions = await stripe().subscriptions.list({
      customer: customerId,
      status: 'all',
      limit: 20,
    });
    // Reutiliza la compra pendiente para que recargar/reintentar no cree otro cobro.
    const pending = subscriptions.data.find(
      (s) => s.status === 'incomplete' && s.items.data[0]?.price.id === price.id,
    );
    if (pending)
      return paymentResult(
        await stripe().subscriptions.retrieve(pending.id, {
          expand: ['latest_invoice.confirmation_secret'],
        }),
      );
    const live = await liveStripeSubscription(organization.id);
    if (live) {
      if (live.pending_update?.subscription_items?.some((item) => idOf(item.price) === price.id)) {
        return paymentResult(
          await stripe().subscriptions.retrieve(live.id, {
            expand: ['latest_invoice.confirmation_secret'],
          }),
        );
      }
      const item = live.items.data[0];
      if (item?.price.id === price.id && live.status === 'active') {
        await this.refresh(userId);
        return { status: 'updated', message: 'Ya tienes este plan contratado.' };
      }
      const trialing = live.status === 'trialing';
      try {
        const updated = await stripe().subscriptions.update(live.id, {
          items: [{ id: item?.id, price: price.id }],
          ...(trialing ? { trial_end: 'now' as const } : {}),
          proration_behavior: trialing ? 'none' : 'always_invoice',
          payment_behavior: 'pending_if_incomplete',
          cancel_at_period_end: false,
          expand: ['latest_invoice.confirmation_secret'],
        });
        await syncSubscription(updated);
        const invoice = updated.latest_invoice;
        if (
          typeof invoice === 'object' &&
          invoice &&
          invoice.status === 'open' &&
          invoice.amount_remaining > 0
        ) {
          return paymentResult(updated);
        }
        await this.refresh(userId);
        return { status: 'updated', message: 'Plan cambiado correctamente.' };
      } catch (error) {
        if (error instanceof Stripe.errors.StripeCardError) {
          throw new AppError(
            402,
            'Tu banco rechazó el cobro. Actualiza tu tarjeta e intenta de nuevo.',
          );
        }
        throw error;
      }
    }
    const subscription = await stripe().subscriptions.create(
      {
        customer: customerId,
        items: [{ price: price.id }],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
          payment_method_types: ['card'],
        },
        expand: ['latest_invoice.confirmation_secret'],
        metadata: { organizationId: String(organization.id) },
      },
      {
        idempotencyKey: `ganadoia-purchase-${organization.id}-${price.id}-${subscriptions.data[0]?.id ?? 'first'}`,
      },
    );
    await syncSubscription(subscription);
    return paymentResult(subscription);
  },

  /**
   * Lleva a la base local lo que ya ocurrió en Stripe tras confirmar un pago en el navegador.
   * Así el plan se activa al instante aunque el webhook todavía no haya llegado.
   */
  async refresh(userId: number, setupIntentId?: string, paymentIntentId?: string) {
    const organization = await ownerOrganization(userId);
    if (!organization.stripeCustomerId) return { message: 'Sin pagos registrados.' };
    if (setupIntentId) {
      const setupIntent = await stripe().setupIntents.retrieve(setupIntentId);
      if (idOf(setupIntent.customer) !== organization.stripeCustomerId)
        throw new AppError(403, 'El método de pago no pertenece a tu organización.');
      if (setupIntent.status !== 'succeeded')
        throw new AppError(409, 'Stripe todavía no confirmó el método de pago.');
      await applySetupIntent(setupIntent);
    }
    if (paymentIntentId) {
      const paymentIntent = await stripe().paymentIntents.retrieve(paymentIntentId);
      if (idOf(paymentIntent.customer) !== organization.stripeCustomerId)
        throw new AppError(403, 'El pago no pertenece a tu organización.');
      if (paymentIntent.status !== 'succeeded')
        throw new AppError(409, 'Stripe todavía no confirmó el pago.');
    }
    const subscriptions = await stripe().subscriptions.list({
      customer: organization.stripeCustomerId,
      status: 'all',
      limit: 5,
      expand: ['data.latest_invoice'],
    });
    for (const subscription of subscriptions.data) {
      await syncSubscription(subscription);
      const invoice = subscription.latest_invoice;
      if (typeof invoice === 'object' && invoice?.status === 'paid')
        await recordInvoice(invoice, 'APPROVED');
    }
    const current = await billingRepository.currentSubscription(organization.id);
    const active = subscriptions.data.some((s) => s.status === 'active' && !s.pending_update);
    return { message: 'Suscripción actualizada.', active, planCode: current?.planCode ?? null };
  },

  async portal(userId: number) {
    const organization = await ownerOrganization(userId);
    const customerId = await ensureCustomer(organization);
    const session = await stripe().billingPortal.sessions.create({
      customer: customerId,
      configuration: await portalConfiguration(),
      return_url: `${env.FRONTEND_URL}/propietario/suscripcion`,
    });
    return { url: session.url };
  },

  async handleWebhook(payload: Buffer, signature: string | undefined) {
    if (!env.STRIPE_WEBHOOK_SECRET)
      throw new AppError(503, 'El webhook de Stripe no está configurado.');
    let event: Stripe.Event;
    try {
      event = stripe().webhooks.constructEvent(payload, signature ?? '', env.STRIPE_WEBHOOK_SECRET);
    } catch {
      throw new AppError(400, 'Firma de Stripe no válida.');
    }
    if (await billingRepository.eventProcessed(event.id)) return;

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed':
        // Se consulta la versión actual porque Stripe no garantiza el orden de los eventos.
        await syncSubscription(await stripe().subscriptions.retrieve(event.data.object.id));
        break;
      case 'invoice.paid':
        await recordInvoice(event.data.object, 'APPROVED');
        break;
      case 'invoice.payment_failed':
        await recordInvoice(event.data.object, 'REJECTED');
        break;
      case 'setup_intent.succeeded':
        await applySetupIntent(event.data.object);
        break;
      default:
        break;
    }
    await billingRepository.markEventProcessed(event.id, event.type);
  },
};
