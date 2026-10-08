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

export const billingApi = {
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
