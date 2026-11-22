import { apiRequest } from '../services/api/client';
import type { VaccinationInput, TreatmentInput } from '../models/veterinary.model';

export const veterinaryApi = {
  createVaccination: (token: string, input: VaccinationInput) =>
    apiRequest<{ id: number; message: string }>('/owner/vaccinations', {
      method: 'POST',
      body: input,
      token,
    }),
  createTreatment: (token: string, input: TreatmentInput) =>
    apiRequest<{ ids: number[]; message: string }>('/owner/treatments', {
      method: 'POST',
      body: input,
      token,
    }),
  completeVaccination: (token: string, vaccinationId: number, ranchId: number) =>
    apiRequest<{ message: string }>(`/owner/vaccinations/${vaccinationId}/complete`, {
      method: 'POST',
      body: { ranchId },
      token,
    }),
  completeTreatment: (token: string, treatmentId: number, ranchId: number) =>
    apiRequest<{ message: string }>(`/owner/treatments/${treatmentId}/complete`, {
      method: 'POST',
      body: { ranchId },
      token,
    }),
};
