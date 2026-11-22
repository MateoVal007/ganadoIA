import { apiRequest } from '../services/api/client';
import type { PlatformAdminData, PlanInput } from '../models/admin.model';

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
