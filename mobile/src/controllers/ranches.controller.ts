import { apiRequest } from '../services/api/client';
import type { RanchInput } from '../models/ranches.model';

export const ranchesApi = {
  create: (token: string, input: RanchInput) =>
    apiRequest<{ id: number; message: string }>('/owner/ranches', {
      method: 'POST',
      body: input,
      token,
    }),
  update: (token: string, id: number, ranchId: number, input: RanchInput) =>
    apiRequest<{ message: string }>(`/owner/records/ranches/${id}`, {
      method: 'PUT',
      body: { ranchId, ...input },
      token,
    }),
};
