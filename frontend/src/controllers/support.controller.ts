import { apiClient } from '../infrastructure/api/client';
import { persistentSession } from '../models/session.model';

export type SupportTicket = {
  id: number;
  ticketNumber: string;
  subject: string;
  category?: string;
  priority: string;
  status: string;
  assignedAgentId?: number | null;
  createdAt: string;
  updatedAt: string;
  customer: string;
  customerEmail: string;
  organization: string;
};
export type SupportMessage = {
  id: number;
  message: string;
  createdAt: string;
  sender: 'agent' | 'customer';
  senderName: string;
};
const auth = () => ({ headers: { Authorization: `Bearer ${persistentSession.token() ?? ''}` } });
export const supportApi = {
  async tickets() {
    return (
      await apiClient.get<{ mode: 'agent' | 'customer'; tickets: SupportTicket[] }>(
        '/support/tickets',
        auth(),
      )
    ).data;
  },
  async create(input: {
    ranchId: number;
    subject: string;
    category?: string;
    priority: string;
    message: string;
  }) {
    return (await apiClient.post<{ message: string }>('/support/tickets', input, auth())).data;
  },
  async messages(id: number) {
    return (await apiClient.get<SupportMessage[]>(`/support/tickets/${id}/messages`, auth())).data;
  },
  async send(id: number, message: string) {
    return (
      await apiClient.post<{ message: string }>(
        `/support/tickets/${id}/messages`,
        { message },
        auth(),
      )
    ).data;
  },
  async accept(id: number) {
    return (
      await apiClient.post<{ message: string }>(`/support/tickets/${id}/accept`, undefined, auth())
    ).data;
  },
  async close(id: number) {
    return (
      await apiClient.post<{ message: string }>(`/support/tickets/${id}/close`, undefined, auth())
    ).data;
  },
  async remove(id: number) {
    return (await apiClient.delete<{ message: string }>(`/support/tickets/${id}`, auth())).data;
  },
};
