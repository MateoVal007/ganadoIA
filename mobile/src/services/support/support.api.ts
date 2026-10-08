import { apiRequest } from '../api/client';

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

export const supportApi = {
  tickets: (token: string) =>
    apiRequest<{ mode: 'agent' | 'customer'; tickets: SupportTicket[] }>('/support/tickets', {
      token,
    }),
  create: (
    token: string,
    input: {
      ranchId: number;
      subject: string;
      category?: string;
      priority: string;
      message: string;
    },
  ) => apiRequest<{ message: string }>('/support/tickets', { method: 'POST', body: input, token }),
  messages: (token: string, id: number) =>
    apiRequest<SupportMessage[]>(`/support/tickets/${id}/messages`, { token }),
  send: (token: string, id: number, message: string) =>
    apiRequest<{ message: string }>(`/support/tickets/${id}/messages`, {
      method: 'POST',
      body: { message },
      token,
    }),
  accept: (token: string, id: number) =>
    apiRequest<{ message: string }>(`/support/tickets/${id}/accept`, { method: 'POST', token }),
  close: (token: string, id: number) =>
    apiRequest<{ message: string }>(`/support/tickets/${id}/close`, { method: 'POST', token }),
  remove: (token: string, id: number) =>
    apiRequest<{ message: string }>(`/support/tickets/${id}`, { method: 'DELETE', token }),
};
