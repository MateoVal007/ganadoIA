import { apiRequest } from '../services/api/client';
import type { ZoneInput } from '../models/zones.model';

export const zonesApi = {
  create: (token: string, ranchId: number, input: ZoneInput) =>
    apiRequest<{ id: number; message: string }>('/owner/zones', {
      method: 'POST',
      body: { ranchId, ...input },
      token,
    }),
  update: (token: string, id: number, ranchId: number, input: ZoneInput) =>
    apiRequest<{ message: string }>(`/owner/records/zones/${id}`, {
      method: 'PUT',
      body: { ranchId, ...input },
      token,
    }),
};
