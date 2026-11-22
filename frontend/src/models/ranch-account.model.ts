import type { OwnerData } from './owner-dashboard.model';
import { text } from '../utils/owner-format';
import { persistentSession } from './session.model';

// Cada cuenta opera en un único país (el de su registro) y lleva sus finanzas en esa moneda.
const localCurrencies: Record<string, string> = {
  Bolivia: 'BOB',
  Argentina: 'ARS',
  México: 'MXN',
  Chile: 'CLP',
};

export const accountCountry = (data: OwnerData) =>
  text(data.context?.organizationCountry, persistentSession.user()?.country ?? 'Bolivia');

export const localCurrency = (data: OwnerData) => localCurrencies[accountCountry(data)] ?? 'BOB';
