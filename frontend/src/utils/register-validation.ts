import type { CountryCode } from '../models/commerce.model';

// Las mismas reglas viven en backend/src/validators/auth.schemas.ts; si cambias una, cambia ambas.

/** Dígitos del número local (sin el código de país) que acepta cada país. */
export const phoneDigits: Record<CountryCode, number> = { BO: 8, AR: 10, MX: 10, CL: 9 };

const NAME_PATTERN = /^\p{L}+(?:[ '-]\p{L}+)*$/u;
const REPEATED_CHAR = /(\p{L})\1\1/iu;
const VOWEL = /[aeiouáéíóúüàèìòùâêîôû]/i;
const EMAIL_PATTERN =
  /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

/** Quita espacios sobrantes: al inicio, al final y dobles entre palabras. */
export const cleanName = (value: string) => value.trim().replace(/\s+/g, ' ');

export function validatePersonName(raw: string, field: 'El nombre' | 'El apellido') {
  const value = cleanName(raw);
  if (!value) return `${field} es obligatorio.`;
  if (value.length < 2) return `${field} debe tener al menos 2 letras.`;
  if (value.length > 50) return `${field} no puede superar 50 caracteres.`;
  if (/\d/.test(value)) return `${field} no puede contener números.`;
  if (!NAME_PATTERN.test(value)) return `${field} solo puede contener letras y espacios.`;
  if (REPEATED_CHAR.test(value))
    return `${field} no puede repetir la misma letra 3 veces seguidas.`;
  if (!VOWEL.test(value)) return `${field} no parece válido.`;
  if (value.split(' ').length > 4) return `${field} no puede tener más de 4 palabras.`;
  if (value.split(' ').some((word) => word.length > 20))
    return `${field} tiene una palabra demasiado larga.`;
  return '';
}

export function validateEmail(raw: string) {
  const value = raw.trim();
  if (!value) return 'El correo es obligatorio.';
  if (/\s/.test(value)) return 'El correo no puede contener espacios.';
  if (value.length > 191) return 'El correo no puede superar 191 caracteres.';
  if (!EMAIL_PATTERN.test(value) || value.includes('..'))
    return 'Ingresa un correo válido, por ejemplo nombre@gmail.com.';
  const domain = value.split('@')[1].toLowerCase();
  if (DISPOSABLE_DOMAINS.has(domain))
    return 'No se aceptan correos temporales. Usa un correo personal o de trabajo.';
  const suggestion = suggestEmail(value);
  if (suggestion) return `¿Quisiste decir ${suggestion}? Revisa el correo.`;
  return '';
}

/** Si el dominio tiene un error de tipeo conocido ("gmial.com"), devuelve el correo corregido. */
export function suggestEmail(raw: string) {
  const [user, domain] = raw.trim().toLowerCase().split('@');
  const fixed = domain ? DOMAIN_TYPOS[domain] : undefined;
  return user && fixed ? `${user}@${fixed}` : '';
}

// Servicios de correo desechable: se usan para crear cuentas falsas o invitar sin dueño real.
// La misma lista vive en backend/src/validators/auth.schemas.ts.
export const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'yopmail.com',
  'guerrillamail.com',
  'sharklasers.com',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'throwawaymail.com',
  'getnada.com',
  'trashmail.com',
  'maildrop.cc',
  'dispostable.com',
  'fakeinbox.com',
  'mohmal.com',
]);

// Errores de tipeo frecuentes en los dominios más usados.
const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gnail.com': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'icloud.co': 'icloud.com',
};

export function validatePhone(raw: string, country: CountryCode) {
  const digits = raw.replace(/\D/g, '');
  const expected = phoneDigits[country];
  if (!digits) return 'El número de teléfono es obligatorio.';
  if (digits.length !== expected) return `El número debe tener exactamente ${expected} dígitos.`;
  if (/^(\d)\1+$/.test(digits)) return 'Ingresa un número de teléfono real.';
  if (country === 'BO' && !/^[67]/.test(digits))
    return 'En Bolivia el celular debe empezar con 6 o 7.';
  return '';
}
