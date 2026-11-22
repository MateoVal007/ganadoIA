import { apiRequest } from '../services/api/client';
import type { InventoryInput } from '../models/inventory.model';

export const inventoryApi = {
  create: (token: string, input: InventoryInput) =>
    apiRequest<{ id: number; message: string }>('/owner/inventory', {
      method: 'POST',
      body: input,
      token,
    }),
  update: (token: string, id: number, input: InventoryInput) =>
    apiRequest<{ message: string }>(`/owner/records/inventory/${id}`, {
      method: 'PUT',
      body: input,
      token,
    }),
};
