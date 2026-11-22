import { apiRequest } from '../services/api/client';
import type { RanchChatContact, RanchChatMessage } from '../models/ranch-chat.model';

export const ranchChatApi = {
  contacts: (token: string, ranchId: number) =>
    apiRequest<{ ranchName: string; contacts: RanchChatContact[] }>(
      `/ranch-chat/contacts?ranchId=${ranchId}`,
      { token },
    ),
  conversation: (token: string, ranchId: number, peerUserId: number) =>
    apiRequest<{ messages: RanchChatMessage[] }>(
      `/ranch-chat/conversations/${peerUserId}?ranchId=${ranchId}`,
      { token },
    ),
  send: (token: string, ranchId: number, peerUserId: number, message: string) =>
    apiRequest<{ message: string }>('/ranch-chat/messages', {
      method: 'POST',
      token,
      body: { ranchId, recipientId: peerUserId, message },
    }),
  clear: (token: string, ranchId: number, peerUserId: number) =>
    apiRequest<{ message: string }>(`/ranch-chat/conversations/${peerUserId}?ranchId=${ranchId}`, {
      method: 'DELETE',
      token,
    }),
};
