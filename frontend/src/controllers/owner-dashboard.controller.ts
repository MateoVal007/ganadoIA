import axios from 'axios';
import { apiClient } from '../infrastructure/api/client';
import { persistentSession } from '../models/session.model';

export interface OwnerData {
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
  feedingRecords: Array<Record<string, unknown>>;
  pendingInvitations: Array<Record<string, unknown>>;
  subscription: null | Record<string, unknown>;
}

const authenticated = () => ({
  headers: { Authorization: `Bearer ${persistentSession.token() ?? ''}` },
});

export const ownerDashboardApi = {
  async updateProfile(input: Record<string, unknown>) {
    return (
      await apiClient.put<{ message: string; profile: Record<string, unknown> }>(
        '/owner/profile',
        input,
        authenticated(),
      )
    ).data;
  },
  async plans(country = 'Bolivia') {
    return (
      await apiClient.get<Array<Record<string, unknown>>>('/owner/plans', { params: { country } })
    ).data;
  },
  async data(ranchId?: number) {
    // Es la consulta más pesada del panel: tiene más tiempo que el resto y, si no llega respuesta
    // (red lenta o base recién encendida), se reintenta una vez antes de mostrar el error.
    const request = () =>
      apiClient.get<OwnerData>('/owner/data', {
        ...authenticated(),
        params: ranchId ? { ranchId } : undefined,
        timeout: 30_000,
      });
    try {
      return (await request()).data;
    } catch (error) {
      if (axios.isAxiosError(error) && !error.response) return (await request()).data;
      throw error;
    }
  },
  async markNotificationsRead() {
    return (
      await apiClient.post<{ message: string }>(
        '/owner/notifications/read',
        undefined,
        authenticated(),
      )
    ).data;
  },
  async notifications() {
    return (
      await apiClient.get<Array<Record<string, unknown>>>('/owner/notifications', authenticated())
    ).data;
  },
  async changePlan(planCode: string, billingPeriod: 'MONTHLY' | 'ANNUAL', ranchId: number) {
    return (
      await apiClient.post<{ message: string }>(
        '/owner/subscription/change',
        { planCode, billingPeriod, ranchId },
        authenticated(),
      )
    ).data;
  },
  async createAnimals(animals: Array<Record<string, unknown>>, ranchId: number) {
    return (
      await apiClient.post<{ created: number }>(
        '/owner/animals',
        { animals, ranchId },
        authenticated(),
      )
    ).data;
  },
  async deleteAnimal(animalId: number, ranchId: number) {
    return (
      await apiClient.post<{ message: string }>(
        `/owner/animals/${animalId}/delete`,
        { ranchId },
        authenticated(),
      )
    ).data;
  },
  async markAnimalSold(animalId: number, ranchId: number) {
    return (
      await apiClient.post<{ message: string }>(
        `/owner/animals/${animalId}/mark-sold`,
        { ranchId },
        authenticated(),
      )
    ).data;
  },
  async createZone(input: Record<string, unknown>) {
    return (
      await apiClient.post<{ id: number; message: string }>('/owner/zones', input, authenticated())
    ).data;
  },
  async inviteCollaborator(input: { email: string; role: string }) {
    return (
      await apiClient.post<{ message: string; role: string }>(
        '/owner/collaborators/invite',
        input,
        authenticated(),
      )
    ).data;
  },
  async removeCollaborator(membershipId: number) {
    return (
      await apiClient.post<{ message: string }>(
        `/owner/collaborators/${membershipId}/remove`,
        undefined,
        authenticated(),
      )
    ).data;
  },
  async respondInvitation(invitationId: number, accept: boolean) {
    return (
      await apiClient.post<{ message: string }>(
        `/owner/invitations/${invitationId}/respond`,
        { accept },
        authenticated(),
      )
    ).data;
  },
  async createRoleRecord(
    path: string,
    input: Record<string, unknown>,
    method: 'post' | 'put' = 'post',
  ) {
    return (
      await apiClient.request<{ message: string }>({
        url: `/owner/${path}`,
        method,
        data: input,
        ...authenticated(),
      })
    ).data;
  },
};
