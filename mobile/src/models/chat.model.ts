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
