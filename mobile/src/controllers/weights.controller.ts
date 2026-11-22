import { apiRequest } from '../services/api/client';
import type { WeightUpdateInput } from '../models/weights.model';

export const weightsApi = {
  update: (token: string, id: number, input: WeightUpdateInput) =>
    apiRequest<{ message: string }>(`/owner/weights/${id}`, {
      method: 'PUT',
      body: input,
      token,
    }),
};
