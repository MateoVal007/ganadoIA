export type OutboxItem = {
  id: number;
  userId: number;
  method: string;
  path: string;
  body: unknown;
  label: string;
  createdAt: number;
  status: 'PENDING' | 'FAILED';
  error: string | null;
  operationKey: string;
};
