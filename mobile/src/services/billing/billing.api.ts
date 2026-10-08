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

// La app solo consulta el estado de la suscripción: pagar, cambiar de plan o cancelar se hace
// únicamente en la página web.
export const billingApi = {
  /** Método de pago y renovación del propietario (panel "Método de pago"). */
  status: (token: string) => apiRequest<BillingStatus>('/billing/status', { token }),
  access: (token: string) => apiRequest<SubscriptionAccess>('/billing/access', { token }),
  /** Trae a la app lo que ya se pagó en la web. */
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
