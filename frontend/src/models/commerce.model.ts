export type CountryCode = 'BO' | 'AR' | 'MX' | 'CL';

export interface CountryOption {
  code: CountryCode;
  name: 'Bolivia' | 'Argentina' | 'México' | 'Chile';
  dialCode: string;
  flag: string;
}

export interface Plan {
  id: 'basic' | 'standard' | 'premium' | 'platinum';
  name: string;
  price: number;
  priceUsd?: number;
  description: string;
  features: string[];
  popular?: boolean;
  currency?: 'BOB' | 'ARS' | 'MXN' | 'CLP';
}

export const countries: CountryOption[] = [
  { code: 'BO', name: 'Bolivia', dialCode: '+591', flag: '🇧🇴' },
  { code: 'AR', name: 'Argentina', dialCode: '+54', flag: '🇦🇷' },
  { code: 'MX', name: 'México', dialCode: '+52', flag: '🇲🇽' },
  { code: 'CL', name: 'Chile', dialCode: '+56', flag: '🇨🇱' },
];

export const plans: Plan[] = [
  {
    id: 'basic',
    name: 'Básico',
    price: 0,
    description: 'Para ranchos pequeños que comienzan su transformación digital',
    features: ['3 miembros', '1 rancho', '200 animales', 'Ganado y pesajes'],
  },
  {
    id: 'standard',
    name: 'Estándar',
    price: 899,
    description: 'Control veterinario y alimentación para operaciones medianas',
    features: ['5 miembros', '2 ranchos', '500 animales', 'Veterinaria y reportes'],
    popular: true,
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 1499,
    description: 'Gestión completa para empresas con múltiples ranchos',
    features: ['10 miembros', '5 ranchos', '1500 animales', 'Finanzas y Chat IA'],
  },
  {
    id: 'platinum',
    name: 'Platinum',
    price: 2499,
    description: 'Solución empresarial sin límites y soporte dedicado',
    features: ['15 miembros', 'Ranchos sin límite', 'Animales sin límite', 'Soporte prioritario'],
  },
];
