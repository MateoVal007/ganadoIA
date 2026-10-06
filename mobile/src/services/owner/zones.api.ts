import { apiRequest } from '../api/client';

export type ZoneType =
  | 'WATER' | 'FEEDING' | 'CORRAL' | 'GRAZING' | 'VETERINARY' | 'ISOLATION' | 'OTHER';

export type ZoneInput = {
  name: string;
  zoneType: ZoneType;
  capacity?: number;
  description?: string;
};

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
