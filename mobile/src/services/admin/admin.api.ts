import { apiRequest } from '../api/client';

export type PlatformAdminData = {
  clients: Array<Record<string, unknown>>;
  plans: Array<Record<string, unknown>>;
  subscriptions: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  tickets: Array<Record<string, unknown>>;
  supportAgents: Array<Record<string, unknown>>;
};

export type PlanInput = {
  code: string;
  name: string;
  description?: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: 'USD';
  trialDays: number;
  recommended: boolean;
  /** Color base de la tarjeta (#rrggbb) y si es metálica animada o normal. */
  cardColor: string;
  cardMetallic: boolean;
  limits: { MEMBERS: number; RANCHES: number; ANIMALS: number; AI_QUERIES: number };
};

export const adminApi = {
  data: (token: string) => apiRequest<PlatformAdminData>('/admin/data', { token }),
  savePlan: (token: string, input: PlanInput, id?: number) =>
    apiRequest<{ message: string }>(id ? `/admin/plans/${id}` : '/admin/plans', {
      method: id ? 'PUT' : 'POST',
      body: input,
      token,
    }),
  restorePlan: (token: string, id: number) =>
    apiRequest<{ message: string }>(`/admin/plans/${id}/restore`, {
      method: 'POST',
      body: {},
      token,
    }),
  archivePlan: (token: string, id: number) =>
    apiRequest<{ message: string }>(`/admin/plans/${id}`, { method: 'DELETE', token }),
  createSupportAgent: (
    token: string,
    input: { firstName: string; lastName: string; email: string; password: string },
  ) =>
    apiRequest<{ message: string }>('/admin/support-agents', {
      method: 'POST',
      body: input,
      token,
    }),
};
