import { apiRequest } from '../services/api/client';
import type { FinanceInput } from '../models/finances.model';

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
