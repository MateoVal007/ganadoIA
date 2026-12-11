import type { RegisterUserInput } from './auth.model';

function readStored<T>(key: string): T | null {
  try {
    const value = sessionStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

const MAX_TEXT = 200;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const PLAN_CODE = /^[A-Za-z0-9_-]{1,40}$/;

/** Limpia un texto antes de guardarlo: sin caracteres de control y con largo máximo. */
export function cleanStoredText(value: unknown, max = MAX_TEXT): string {
  return String(value ?? '')
    .replace(CONTROL_CHARS, '')
    .trim()
    .slice(0, max);
}

/** Copia solo valores JSON simples (texto, número, booleano, listas y objetos) para guardarlos. */
export function cleanStoredJson(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === 'string') return value.replace(CONTROL_CHARS, '').slice(0, 5000);
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value))
    return value.slice(0, 5000).map((item) => cleanStoredJson(item, depth + 1));
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== '__proto__' && key !== 'constructor' && key !== 'prototype')
        .map(([key, item]) => [cleanStoredText(key, 60), cleanStoredJson(item, depth + 1)]),
    );
  }
  return null;
}

/** Texto sin "<" ni ">": evita guardar HTML o scripts que luego se puedan inyectar. */
const SAFE_STORED_VALUE = /^[^<>]*$/;

/** Guarda en sessionStorage solo si el valor ya limpio no contiene HTML. */
export function storeSafely(key: string, value: string) {
  if (!SAFE_STORED_VALUE.test(value)) return;
  sessionStorage.setItem(key, value);
}

export const registrationFlow = {
  planCode: () => sessionStorage.getItem('selectedPlan'),
  planName: () => sessionStorage.getItem('selectedPlanName'),
  selectPlan(code: string, name: string) {
    if (!PLAN_CODE.test(code)) return;
    sessionStorage.setItem('selectedPlan', code);
    storeSafely('selectedPlanName', cleanStoredText(name, 80));
  },
  clearPlan() {
    sessionStorage.removeItem('selectedPlan');
    sessionStorage.removeItem('selectedPlanName');
  },
  registration: () => readStored<RegisterUserInput>('pendingRegistration'),
  saveRegistration: (input: RegisterUserInput) => {
    const clean: RegisterUserInput = {
      firstName: cleanStoredText(input.firstName, 80),
      lastName: cleanStoredText(input.lastName, 80),
      email: cleanStoredText(input.email, 160),
      phone: cleanStoredText(input.phone, 30),
      country: cleanStoredText(input.country, 60),
    };
    storeSafely('pendingRegistration', JSON.stringify(clean));
  },
  clearRegistration: () => sessionStorage.removeItem('pendingRegistration'),
  changePlan: () => readStored<Record<string, unknown>>('changePlan'),
  saveChangePlan: (plan: Record<string, unknown>) =>
    storeSafely('changePlan', JSON.stringify(cleanStoredJson(plan))),
  clearChangePlan: () => sessionStorage.removeItem('changePlan'),
};
