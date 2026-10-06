export const text = (value: unknown, fallback = '—') =>
  value === null || value === undefined || value === '' ? fallback : String(value);

export const num = (value: unknown) => Number(value ?? 0);

export const formatDate = (value: unknown) => {
  if (!value) return '—';
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' }).format(parsed);
};

export const money = (value: unknown, currency = 'BOB') =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency }).format(num(value));
