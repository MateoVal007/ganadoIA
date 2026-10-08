import { apiRequest } from '../api/client';

export type BillingPeriod = 'MONTHLY' | 'ANNUAL';

export type SubscriptionAccess = {
  locked: boolean;
  memberLocked?: boolean;
  organizationName?: string;
  planCode?: string | null;
  planName?: string | null;
  status?: string | null;
  endDate?: string | null;
  billingPeriod?: BillingPeriod;
  /** La suscripción que terminó era la prueba gratuita. */
  trialEnded?: boolean;
  /** Fecha en que se eliminarán los datos si no paga. */
  deletionDate?: string | null;
  outstandingUsd?: number | null;
  paymentsEnabled?: boolean;
};

export type BillingStatus = {
  enabled: boolean;
  planCode?: string | null;
  localStatus?: string | null;
  endDate?: string | null;
  status?: string | null;
  cancelAtPeriodEnd?: boolean;
  hasPaymentMethod?: boolean;
  card?: { brand: string; last4: string } | null;
  hasCustomer?: boolean;
};

export const billingApi = {
  /** Método de pago y renovación del propietario (panel "Método de pago" de la web). */
  status: (token: string) => apiRequest<BillingStatus>('/billing/status', { token }),
  /** Portal de Stripe para administrar pagos y facturas. */
  portal: (token: string) =>
    apiRequest<{ url: string }>('/billing/portal', { method: 'POST', body: {}, token }),
  /** testMode indica que Stripe usa claves de prueba (se aceptan tarjetas de prueba). */
  config: () => apiRequest<{ enabled: boolean; testMode: boolean }>('/billing/config'),
  changePlanLink: (token: string, planCode: string, billingPeriod: BillingPeriod) =>
    apiRequest<
      | { status: 'updated'; message: string }
      | { status: 'requires_payment'; url: string; message: string }
    >('/billing/change-plan-link', {
      method: 'POST',
      body: { planCode, billingPeriod },
      token,
      timeoutMs: 30_000,
    }),
  access: (token: string) => apiRequest<SubscriptionAccess>('/billing/access', { token }),
  /** Página de pago de Stripe para abrir en el navegador del teléfono. */
  renewLink: (token: string, planCode: string, billingPeriod: BillingPeriod) =>
    apiRequest<{ url: string }>('/billing/renew-link', {
      method: 'POST',
      body: { planCode, billingPeriod },
      token,
    }),
  refresh: (token: string) =>
    apiRequest<{ message: string; active?: boolean; planCode?: string | null }>(
      '/billing/refresh',
      {
        method: 'POST',
        body: {},
        token,
        timeoutMs: 30_000,
      },
    ),
};
