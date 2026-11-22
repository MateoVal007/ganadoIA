import { apiRequest } from '../services/api/client';
import type { SubscriptionAccess, BillingStatus } from '../models/billing.model';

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
