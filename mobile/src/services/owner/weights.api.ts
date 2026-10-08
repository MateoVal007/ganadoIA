import { apiRequest } from '../api/client';

export type WeightUpdateInput = {
  ranchId: number;
  weight: number;
  date: string;
  method?: string;
  observations?: string;
};

export const weightsApi = {
  update: (token: string, id: number, input: WeightUpdateInput) =>
    apiRequest<{ message: string }>(`/owner/weights/${id}`, {
      method: 'PUT',
      body: input,
      token,
    }),
};
