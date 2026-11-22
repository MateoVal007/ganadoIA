import { apiRequest } from '../services/api/client';
import type { ChatConversation, ChatDerivation } from '../models/chat.model';

export const chatApi = {
  conversation: (token: string, ranchId: number) =>
    apiRequest<ChatConversation>(`/chat?ranchId=${ranchId}`, { token }),
  ask: (token: string, ranchId: number, message: string) =>
    apiRequest<ChatConversation>('/chat/messages', {
      method: 'POST',
      body: { ranchId, message },
      token,
    }),
  derive: (token: string, ranchId: number, messageId: number) =>
    apiRequest<{ message: string; conversation: ChatConversation }>(
      `/chat/messages/${messageId}/derive`,
      { method: 'POST', body: { ranchId }, token },
    ),
  clear: (token: string, ranchId: number) =>
    apiRequest<{ message: string }>(`/chat?ranchId=${ranchId}`, { method: 'DELETE', token }),
  inbox: (token: string, ranchId: number) =>
    apiRequest<ChatDerivation[]>(`/chat/derivations?ranchId=${ranchId}`, { token }),
  answer: (token: string, ranchId: number, derivationId: number, answer: string) =>
    apiRequest<{ message: string }>(`/chat/derivations/${derivationId}/answer`, {
      method: 'POST',
      body: { ranchId, answer },
      token,
    }),
};
