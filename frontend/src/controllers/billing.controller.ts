import { apiClient } from '../infrastructure/api/client';
import { persistentSession } from '../models/session.model';

export type BillingPeriod = 'MONTHLY' | 'ANNUAL';

export type BillingIntentResult =
  | { status: 'updated'; message: string }
  | {
      status: 'requires_setup' | 'requires_payment';
      clientSecret: string;
      message: string;
      amountUsd?: number;
    };

export interface BillingStatus {
  enabled: boolean;
  planCode?: string | null;
  localStatus?: string | null;
  endDate?: string | null;
  managedByStripe?: boolean;
  status?: string | null;
  cancelAtPeriodEnd?: boolean;
  hasPaymentMethod?: boolean;
  card?: { brand: string; last4: string } | null;
  hasCustomer?: boolean;
}

export interface SubscriptionAccess {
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
}

const authenticated = () => ({
  headers: { Authorization: `Bearer ${persistentSession.token() ?? ''}` },
});

export const billingApi = {
  async config() {
    return (
      await apiClient.get<{ enabled: boolean; publishableKey: string | null; testMode: boolean }>(
        '/billing/config',
      )
    ).data;
  },
  async status() {
    return (await apiClient.get<BillingStatus>('/billing/status', authenticated())).data;
  },
  async startTrial(billingPeriod: BillingPeriod) {
    return (
      await apiClient.post<BillingIntentResult>(
        '/billing/trial',
        { billingPeriod },
        { ...authenticated(), timeout: 30_000 },
      )
    ).data;
  },
  async changePlan(planCode: string, billingPeriod: BillingPeriod) {
    return (
      await apiClient.post<BillingIntentResult>(
        '/billing/change-plan',
        { planCode, billingPeriod },
        { ...authenticated(), timeout: 30_000 },
      )
    ).data;
  },
  async access() {
    return (await apiClient.get<SubscriptionAccess>('/billing/access', authenticated())).data;
  },
  async renew(planCode: string, billingPeriod: BillingPeriod) {
    return (
      await apiClient.post<BillingIntentResult>(
        '/billing/renew',
        { planCode, billingPeriod },
        { ...authenticated(), timeout: 30_000 },
      )
    ).data;
  },
  async refresh(setupIntentId?: string, paymentIntentId?: string) {
    return (
      await apiClient.post<{ message: string; active?: boolean; planCode?: string | null }>(
        '/billing/refresh',
        { setupIntentId, paymentIntentId },
        { ...authenticated(), timeout: 30_000 },
      )
    ).data;
  },
  async portal() {
    return (await apiClient.post<{ url: string }>('/billing/portal', {}, authenticated())).data;
  },
};
