import { apiRequest } from '../api/client';

export type FieldReportInput = {
  ranchId: number;
  description: string;
  imageData?: string;
};

export const fieldReportsApi = {
  create: (token: string, input: FieldReportInput) =>
    apiRequest<{ id: number; message: string }>('/owner/field-reports', {
      method: 'POST',
      body: input,
      token,
    }),
  update: (token: string, id: number, ranchId: number, description: string) =>
    apiRequest<{ message: string }>(`/owner/records/fieldReports/${id}`, {
      method: 'PUT',
      body: { ranchId, description },
      token,
    }),
};
