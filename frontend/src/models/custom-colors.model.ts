export const CUSTOM_SLOTS = 12;
const STORAGE_KEY = 'ganadoia.customColors';

export const readCustom = (): string[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(stored)
      ? stored.filter((c) => typeof c === 'string').slice(0, CUSTOM_SLOTS)
      : [];
  } catch {
    return [];
  }
};

export function saveCustom(next: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Sin almacenamiento disponible: los colores personalizados duran lo que dure la página.
  }
}
