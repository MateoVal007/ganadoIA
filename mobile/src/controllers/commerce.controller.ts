import { apiRequest } from '../services/api/client';
import type { PlanRow } from '../models/commerce.model';

export const commerceApi = {
  plans: (country = 'Bolivia') =>
    apiRequest<PlanRow[]>(`/owner/plans?country=${encodeURIComponent(country)}`),
};
