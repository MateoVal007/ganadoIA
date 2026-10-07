import { apiClient } from '../infrastructure/api/client';
import { persistentSession } from '../models/session.model';

export type ChatMessage = {
  id: number;
  sender: 'USER' | 'ASSISTANT' | 'RESPONSIBLE';
  content: string;
  topic: string | null;
  canAnswer: boolean | null;
  createdAt: string;
  derivationId: number | null;
  derivationStatus: 'PENDING' | 'ANSWERED' | null;
  derivationTo: string | null;
  responderName: string | null;
  /** Reportes de campo (con foto) que acompañan la respuesta del asistente. */
  reports?: ChatReport[];
};
export type ChatReport = {
  id: number;
  description: string;
  imageData: string | null;
  author: string | null;
  createdAt: string;
};
export type ChatConversation = {
  ranchName: string;
  role: string;
  configured: boolean;
  usage: { plan: string | null; limit: number; used: number };
  messages: ChatMessage[];
};
export type ChatDerivation = {
  id: number;
  question: string;
  status: 'PENDING' | 'ANSWERED';
  answer: string | null;
  createdAt: string;
  answeredAt: string | null;
  askedBy: string;
};

const auth = () => ({ headers: { Authorization: `Bearer ${persistentSession.token() ?? ''}` } });

export const chatApi = {
  async conversation(ranchId: number) {
    return (await apiClient.get<ChatConversation>('/chat', { ...auth(), params: { ranchId } }))
      .data;
  },
  // La IA puede tardar más que el límite general de 10 segundos del cliente.
  async ask(ranchId: number, message: string) {
    return (
      await apiClient.post<ChatConversation>(
        '/chat/messages',
        { ranchId, message },
        { ...auth(), timeout: 60_000 },
      )
    ).data;
  },
  async derive(ranchId: number, messageId: number) {
    return (
      await apiClient.post<{ message: string; conversation: ChatConversation }>(
        `/chat/messages/${messageId}/derive`,
        { ranchId },
        auth(),
      )
    ).data;
  },
  async clear(ranchId: number) {
    return (
      await apiClient.delete<{ message: string }>('/chat', { ...auth(), params: { ranchId } })
    ).data;
  },
  async inbox(ranchId: number) {
    return (
      await apiClient.get<ChatDerivation[]>('/chat/derivations', { ...auth(), params: { ranchId } })
    ).data;
  },
  async answer(ranchId: number, derivationId: number, answer: string) {
    return (
      await apiClient.post<{ message: string }>(
        `/chat/derivations/${derivationId}/answer`,
        { ranchId, answer },
        auth(),
      )
    ).data;
  },
};
