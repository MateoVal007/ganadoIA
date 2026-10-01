import { apiClient } from '../infrastructure/api/client';
import { persistentSession } from '../models/session.model';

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
  limits: { MEMBERS: number; RANCHES: number; ANIMALS: number; AI_QUERIES: number };
};
const auth = () => ({ headers: { Authorization: `Bearer ${persistentSession.token() ?? ''}` } });
export const platformAdminApi = {
  async data() {
    return (await apiClient.get<PlatformAdminData>('/admin/data', auth())).data;
  },
  async savePlan(input: PlanInput, id?: number) {
    return (
      await apiClient.request<{ message: string }>({
        url: id ? `/admin/plans/${id}` : '/admin/plans',
        method: id ? 'put' : 'post',
        data: input,
        ...auth(),
      })
    ).data;
  },
  async archivePlan(id: number) {
    return (await apiClient.delete<{ message: string }>(`/admin/plans/${id}`, auth())).data;
  },
  async createSupportAgent(input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) {
    return (await apiClient.post<{ message: string }>('/admin/support-agents', input, auth())).data;
  },
};
