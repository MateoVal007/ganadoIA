import type { AuthUser } from '../types/auth';

/**
 * Cada cuenta opera en un único país (el de su registro): sus ranchos están en ese país y sus
 * finanzas se llevan en la moneda local. Los planes se cobran en USD.
 */
const localCurrencies: Record<string, string> = {
  Bolivia: 'BOB',
  Argentina: 'ARS',
  México: 'MXN',
  Chile: 'CLP',
};

export const accountCountry = (
  context: Record<string, unknown> | null | undefined,
  user: AuthUser | null,
) => String(context?.organizationCountry ?? user?.country ?? 'Bolivia');

export const localCurrencyFor = (country: string) => localCurrencies[country] ?? 'BOB';
