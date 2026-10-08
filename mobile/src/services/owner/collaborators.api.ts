import { apiRequest } from '../api/client';

export type CollaboratorRole = 'CO_OWNER' | 'VETERINARIAN' | 'FIELD_COLLABORATOR' | 'PARTNER';

export const collaboratorsApi = {
  invite: (token: string, email: string, role: CollaboratorRole) =>
    apiRequest<{ message: string; role: string }>('/owner/collaborators/invite', {
      method: 'POST',
      body: { email, role },
      token,
    }),
  remove: (token: string, membershipId: number) =>
    apiRequest<{ message: string }>(`/owner/collaborators/${membershipId}/remove`, {
      method: 'POST',
      token,
    }),
};
