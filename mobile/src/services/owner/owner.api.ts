import { apiRequest } from '../api/client';

export type OwnerData = {
  context: null | Record<string, unknown>;
  ranches: Array<Record<string, unknown>>;
  breeds: Array<Record<string, unknown>>;
  animals: Array<Record<string, unknown>>;
  zones: Array<Record<string, unknown>>;
  weights: Array<Record<string, unknown>>;
  movements: Array<Record<string, unknown>>;
  treatments: Array<Record<string, unknown>>;
  vaccinations: Array<Record<string, unknown>>;
  inventory: Array<Record<string, unknown>>;
  finances: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  collaborators: Array<Record<string, unknown>>;
  vaccines: Array<Record<string, unknown>>;
  vaccineCatalog: Array<Record<string, unknown>>;
  financialCategories: Array<Record<string, unknown>>;
  fieldReports: Array<Record<string, unknown>>;
  feedingPlans: Array<Record<string, unknown>>;
  feedingRecords?: Array<Record<string, unknown>>;
  pendingInvitations: Array<Record<string, unknown>>;
  subscription: null | Record<string, unknown>;
};

export type AnimalInput = {
  code: string;
  earTag: string;
  sex: 'MALE' | 'FEMALE';
  breed: string;
  birthDate?: string;
  initialWeight?: number;
  zoneId?: number;
  estimatedValue?: number;
};

export type ProfileInput = {
  firstName: string;
  lastName: string;
  phone?: string;
  country?: string;
  profileImageData?: string;
};

export const ownerApi = {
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
