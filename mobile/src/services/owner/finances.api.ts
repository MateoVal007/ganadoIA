import { apiRequest } from '../api/client';

export type FinanceType = 'INCOME' | 'EXPENSE';

export type FinanceInput = {
  ranchId: number;
  type: FinanceType;
  category: string;
  amount: number;
  currency: string;
  date: string;
  description?: string;
};

export const financesApi = {
  create: (token: string, input: FinanceInput) =>
    apiRequest<{ id: number; message: string }>('/owner/finances', {
      method: 'POST',
      body: input,
      token,
    }),
  update: (token: string, id: number, input: FinanceInput) =>
    apiRequest<{ message: string }>(`/owner/records/finances/${id}`, {
      method: 'PUT',
      body: input,
      token,
    }),
};
