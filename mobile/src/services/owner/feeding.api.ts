import { apiRequest } from '../api/client';

export type FeedingObjective =
  | 'MAINTENANCE' | 'GROWTH' | 'FATTENING' | 'REPRODUCTION' | 'MILK' | 'RECOVERY' | 'OTHER';

export type FeedingPlanInput = {
  ranchId: number;
  name: string;
  objective: FeedingObjective;
  startDate?: string;
  endDate?: string;
  description?: string;
};

export const feedingApi = {
  create: (token: string, input: FeedingPlanInput) =>
    apiRequest<{ id: number; message: string }>('/owner/feeding-plans', {
      method: 'POST',
      body: input,
      token,
    }),
  update: (token: string, id: number, input: FeedingPlanInput) =>
    apiRequest<{ message: string }>(`/owner/records/feeding/${id}`, {
      method: 'PUT',
      body: input,
      token,
    }),
};