import { apiRequest } from '../services/api/client';
import type { FeedingPlanInput } from '../models/feeding.model';

export const feedingApi = {
  create: (token: string, input: FeedingPlanInput) =>
    apiRequest<{ id: number; message: string }>('/owner/feeding-plans', {
      method: 'POST',
      body: input,
      token,
    }),
  update: (token: string, id: number, input: FeedingPlanInput) =>
    apiRequest<{ message: string }>(`/owner/feeding-plans/${id}`, {
      method: 'PUT',
      body: input,
      token,
    }),
};
