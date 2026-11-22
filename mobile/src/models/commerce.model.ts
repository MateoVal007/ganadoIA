export type CountryCode = 'BO' | 'AR' | 'MX' | 'CL';

export const countries: Array<{ code: CountryCode; name: string; dialCode: string }> = [
  { code: 'BO', name: 'Bolivia', dialCode: '+591' },
  { code: 'AR', name: 'Argentina', dialCode: '+54' },
  { code: 'MX', name: 'México', dialCode: '+52' },
  { code: 'CL', name: 'Chile', dialCode: '+56' },
];

export type PlanRow = {
  code: string;
  name: string;
  price: number;
  description: string;
  popular: boolean;
  currency: string;
  limits: Record<string, number>;
  priceUsd?: number;
  annualPriceUsd?: number;
  trialDays?: number;
  /** Apariencia de la tarjeta elegida por el administrador. */
  cardColor?: string | null;
  cardMetallic?: number | boolean | null;
};
