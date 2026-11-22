import { apiRequest } from '../services/api/client';
import type { OwnerData, AnimalInput, ProfileInput } from '../models/owner.model';

export const ownerApi = {
  saveRecord: (
    token: string,
    path: string,
    method: 'PUT' | 'POST',
    body: Record<string, unknown>,
  ) => apiRequest<{ message?: string }>(`/owner/${path}`, { token, method, body }),
  createMovement: (
    token: string,
    input: {
      ranchId: number;
      animalId: number;
      originZoneId: number | null;
      destinationZoneId: number;
      date: string;
      reason: string;
    },
  ) =>
    apiRequest<{ id: number; message: string }>('/owner/movements', {
      method: 'POST',
      body: input,
      token,
    }),
  data: (token: string, ranchId?: number) =>
    apiRequest<OwnerData>(`/owner/data${ranchId ? `?ranchId=${ranchId}` : ''}`, { token }),
  updateProfile: (token: string, input: ProfileInput) =>
    apiRequest<{ message: string; profile: ProfileInput }>('/owner/profile', {
      method: 'PUT',
      body: input,
      token,
    }),
  createAnimals: (token: string, animals: AnimalInput[], ranchId: number) =>
    apiRequest<{ created: number }>('/owner/animals', {
      method: 'POST',
      body: { animals, ranchId },
      token,
    }),
  updateAnimal: (
    token: string,
    id: number,
    ranchId: number,
    input: Omit<AnimalInput, 'initialWeight'>,
  ) =>
    apiRequest<{ message: string }>(`/owner/records/animals/${id}`, {
      method: 'PUT',
      body: { ranchId, ...input },
      token,
    }),
  deleteAnimal: (token: string, id: number, ranchId: number) =>
    apiRequest<{ message: string }>(`/owner/animals/${id}/delete`, {
      method: 'POST',
      body: { ranchId },
      token,
    }),
  markAnimalSold: (token: string, id: number, ranchId: number) =>
    apiRequest<{ message: string }>(`/owner/animals/${id}/mark-sold`, {
      method: 'POST',
      body: { ranchId },
      token,
    }),
  markNotificationsRead: (token: string) =>
    apiRequest<{ message: string }>('/owner/notifications/read', { method: 'POST', token }),
  respondInvitation: (token: string, id: number, accept: boolean) =>
    apiRequest<{ message: string }>(`/owner/invitations/${id}/respond`, {
      method: 'POST',
      body: { accept },
      token,
    }),
};
