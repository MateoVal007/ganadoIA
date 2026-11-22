import { apiRequest } from '../services/api/client';
import type { CollaboratorRole } from '../models/collaborators.model';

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
