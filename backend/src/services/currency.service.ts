type SupportedCountry = 'Bolivia' | 'Argentina' | 'México' | 'Chile';
type SupportedCurrency = 'BOB' | 'ARS' | 'MXN' | 'CLP';

const currencies: Record<SupportedCountry, SupportedCurrency> = {
  Bolivia: 'BOB',
  Argentina: 'ARS',
  México: 'MXN',
  Chile: 'CLP',
};
const fallbackRates: Record<SupportedCurrency, number> = {
  BOB: 12.585617,
  ARS: 1509.9074,
  MXN: 16.968909,
  CLP: 938.181043,
};
let cache: { expiresAt: number; rates: Record<SupportedCurrency, number> } | null = null;

export function normalizeCountry(value?: string): SupportedCountry {
  const country = String(value ?? '')
    .trim()
    .toLocaleLowerCase('es');
  if (country === 'argentina') return 'Argentina';
  if (country === 'méxico' || country === 'mexico') return 'México';
  if (country === 'chile') return 'Chile';
  return 'Bolivia';
}

async function rates() {
  if (cache && cache.expiresAt > Date.now()) return cache.rates;
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error('Exchange service unavailable');
    const data = (await response.json()) as {
      result?: string;
      rates?: Partial<Record<SupportedCurrency, number>>;
    };
    if (data.result !== 'success') throw new Error('Invalid exchange response');
    const next = Object.fromEntries(
      Object.keys(fallbackRates).map((currency) => [
        currency,
        Number(
          data.rates?.[currency as SupportedCurrency] ??
            fallbackRates[currency as SupportedCurrency],
        ),
      ]),
    ) as Record<SupportedCurrency, number>;
    cache = { expiresAt: Date.now() + 6 * 60 * 60 * 1000, rates: next };
    return next;
  } catch {
    return fallbackRates;
  }
}

/** Moneda local en la que cada cuenta registra sus finanzas, según el país de la cuenta. */
export function currencyForCountry(value?: string): SupportedCurrency {
  return currencies[normalizeCountry(value)];
}

export const currencyService = {
  /** Convierte montos locales a USD (referencial, con el tipo de cambio vigente). */
  async toUsd(amount: number, currency: string) {
    if (currency === 'USD') return amount;
    const rate = (await rates())[currency as SupportedCurrency];
    return rate ? amount / rate : 0;
  },
  async quote(countryValue?: string) {
    const country = normalizeCountry(countryValue);
    const currency = currencies[country];
    const currentRates = await rates();
    return { country, currency, rate: currentRates[currency] };
  },
};
