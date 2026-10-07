import { apiRequest } from '../api/client';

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
