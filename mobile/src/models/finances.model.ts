export type FinanceType = 'INCOME' | 'EXPENSE';

export type FinanceInput = {
  ranchId: number;
  type: FinanceType;
  category: string;
  amount: number;
  currency: string;
  date: string;
  description?: string;
};
