import { apiRequest } from '../api/client';

export type FeedingObjective =
  'MAINTENANCE' | 'GROWTH' | 'FATTENING' | 'REPRODUCTION' | 'MILK' | 'RECOVERY' | 'OTHER';

export type FeedingPlanInput = {
  ranchId: number;
  name: string;
  objective: FeedingObjective;
  startDate?: string;
  endDate?: string;
  description?: string;
  status?: string;
  /** Alimentos del inventario con su consumo diario por corral, igual que en la web. */
  items: Array<{ inventoryItemId: number; dailyQuantity: number }>;
  zoneIds: number[];
};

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
