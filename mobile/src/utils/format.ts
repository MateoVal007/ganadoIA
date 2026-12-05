export const text = (value: unknown, fallback = '—') =>
  value === null || value === undefined || value === '' ? fallback : String(value);

export const num = (value: unknown) => Number(value ?? 0);

/**
 * Formatea una fecha. Un día del calendario ("2026-11-05", columnas DATE) se muestra tal cual:
 * leído como hora UTC y convertido a Bolivia (UTC-4) se correría al día anterior.
 */
export const formatDate = (value: unknown) => {
  if (!value) return '—';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw))
    return new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeZone: 'UTC' }).format(
      new Date(`${raw}T00:00:00Z`),
    );
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' }).format(parsed);
};

export const money = (value: unknown, currency = 'BOB') =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency }).format(num(value));
