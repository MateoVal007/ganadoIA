export type PlatformAdminData = {
  clients: Array<Record<string, unknown>>;
  plans: Array<Record<string, unknown>>;
  subscriptions: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  tickets: Array<Record<string, unknown>>;
  supportAgents: Array<Record<string, unknown>>;
};

export type PlanInput = {
  code: string;
  name: string;
  description?: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: 'USD';
  trialDays: number;
  recommended: boolean;
  /** Color base de la tarjeta (#rrggbb) y si es metálica animada o normal. */
  cardColor: string;
  cardMetallic: boolean;
  limits: { MEMBERS: number; RANCHES: number; ANIMALS: number; AI_QUERIES: number };
};
