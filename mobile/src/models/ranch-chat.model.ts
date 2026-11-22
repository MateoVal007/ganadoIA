export type RanchChatContact = {
  id: number;
  firstName: string;
  lastName: string;
  role: string;
  profileImageData: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
};

export type RanchChatMessage = {
  id: number;
  senderUserId: number;
  message: string;
  createdAt: string;
};
