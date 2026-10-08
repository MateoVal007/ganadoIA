import { apiRequest } from '../api/client';

export const subscriptionApi = {
  changePlan: (
    token: string,
    planCode: string,
    billingPeriod: 'MONTHLY' | 'ANNUAL',
    ranchId: number,
  ) =>
    apiRequest<{ message: string }>('/owner/subscription/change', {
      method: 'POST',
      body: { planCode, billingPeriod, ranchId },
      token,
    }),
};
