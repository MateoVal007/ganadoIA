/** Convierte el valor local del calendario a ISO UTC para los endpoints de edición. */
export function localDateTimeToIso(value: string): string | null {
  const parsed = new Date(value.trim().replace(' ', 'T'));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
