import { apiClient } from '../infrastructure/api/client';
import { persistentSession } from '../models/session.model';

export type RanchChatContact = {
  id: number;
  firstName: string;
  lastName: string;
  profileImageData: string | null;
  role: string;
  conversationId: number | null;
  updatedAt: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
};
export type RanchChatMessage = {
  id: number;
  senderUserId: number;
  senderName: string;
  message: string;
  createdAt: string;
};

const auth = () => ({ headers: { Authorization: `Bearer ${persistentSession.token() ?? ''}` } });

export const ranchChatApi = {
  async contacts(ranchId: number) {
    return (
      await apiClient.get<{ ranchId: number; ranchName: string; contacts: RanchChatContact[] }>(
        '/ranch-chat/contacts',
        { ...auth(), params: { ranchId } },
      )
    ).data;
  },
  async conversation(ranchId: number, peerUserId: number) {
    return (
      await apiClient.get<{ conversationId: number | null; messages: RanchChatMessage[] }>(
        `/ranch-chat/conversations/${peerUserId}`,
        { ...auth(), params: { ranchId } },
      )
    ).data;
  },
  async send(ranchId: number, recipientId: number, message: string) {
    return (
      await apiClient.post<{ message: string }>(
        '/ranch-chat/messages',
        { ranchId, recipientId, message },
        auth(),
      )
    ).data;
  },
  async clear(ranchId: number, peerUserId: number) {
    return (
      await apiClient.delete<{ message: string }>(`/ranch-chat/conversations/${peerUserId}`, {
        ...auth(),
        params: { ranchId },
      })
    ).data;
  },
};
