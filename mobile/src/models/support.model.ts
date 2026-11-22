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
