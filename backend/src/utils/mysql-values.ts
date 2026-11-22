export function mysqlDateTime(value: string) {
  return new Date(value).toISOString().slice(0, 19).replace('T', ' ');
}
export const dbValues = (...items: Array<string | number | null | undefined>) =>
  items.map((item) => item ?? null);
