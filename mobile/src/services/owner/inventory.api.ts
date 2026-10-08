import { apiRequest } from '../api/client';

export type InventoryCategory = 'FOOD' | 'MEDICATION' | 'VACCINE' | 'TOOL' | 'SUPPLY' | 'OTHER';

export type InventoryInput = {
  ranchId: number;
  code: string;
  name: string;
  category: InventoryCategory;
  customCategory?: string;
  unit: string;
  quantity: number;
  minimumStock?: number;
  unitCost?: number;
  description?: string;
};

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
