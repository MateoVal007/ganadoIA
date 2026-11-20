// Reglas de la configuración inicial. Las de nombres, superficie, zonas y animales también viven
// en backend/src/validators/auth.schemas.ts (onboardingSchema); si cambias una, cambia ambas.
import { validateBirthDate } from './birth-date';
import { validateEmail } from './register-validation';

export type FieldErrors = Record<string, string>;

// La misma letra 3 veces seguidas ("Pooootrero"); los números sí pueden repetirse ("Ganadera 2000").
const REPEATED_CHAR = /(\p{L})\1\1/iu;
const PUNCTUATION = `.,&'()/-`;
// Dos signos seguidos ("..", ".-", ",,"), salvo cerrar paréntesis antes de un punto o coma.
const DOUBLE_PUNCTUATION = /[.,&'(/-][.,&'()/-]|\)[&'(/-]/;
const letterCount = (value: string) => (value.match(/\p{L}/gu) ?? []).length;
// Un nombre es sobre todo palabras: "Lote 125" o "S.R.L." sí, una tira de números y signos no.
const MAX_NAME_DIGITS = 6;
const MAX_NAME_SIGNS = 4;

/** Conserva solo las primeras `max` coincidencias de `pattern` y borra las demás. */
function keepFirst(value: string, pattern: RegExp, max: number) {
  let seen = 0;
  return value.replace(pattern, (match) => (++seen <= max ? match : ''));
}

/**
 * Limpia un nombre mientras se escribe: empieza con letra, sin caracteres no permitidos, sin dos
 * signos seguidos ni la misma letra tres veces, con pocos números y signos, y espacios ordenados.
 */
export function sanitizeBusinessName(raw: string) {
  const cleaned = raw
    .replace(/[^\p{L}\d .,&'()/-]/gu, '')
    .replace(/([.,&'()/-])[.,&'()/-]+/g, '$1')
    .replace(/(\p{L})\1{2,}/giu, '$1$1')
    .replace(/^[^\p{L}]+/u, '')
    .replace(/\s{2,}/g, ' ');
  return keepFirst(keepFirst(cleaned, /\d/g, MAX_NAME_DIGITS), /[.,&'()/-]/g, MAX_NAME_SIGNS);
}

/** Nombre de organización, rancho o zona: letras, números y signos comunes. */
export function validateBusinessName(raw: string, field: string, required = true) {
  const value = raw.trim().replace(/\s+/g, ' ');
  if (!value) return required ? `${field} es obligatorio.` : '';
  if (value.length < 3) return `${field} debe tener al menos 3 caracteres.`;
  if (value.length > 100) return `${field} no puede superar 100 caracteres.`;
  if (!/^[\p{L}\d .,&'()/-]*$/u.test(value))
    return `${field} solo puede contener letras, números, espacios y ${PUNCTUATION.split('').join(' ')}`;
  if (!/^\p{L}/u.test(value)) return `${field} debe empezar con una letra.`;
  if (letterCount(value) < 3) return `${field} debe tener al menos 3 letras.`;
  if ((value.match(/\d/g) ?? []).length > MAX_NAME_DIGITS)
    return `${field} no puede tener más de ${MAX_NAME_DIGITS} números.`;
  if ((value.match(/[.,&'()/-]/g) ?? []).length > MAX_NAME_SIGNS)
    return `${field} no puede tener más de ${MAX_NAME_SIGNS} signos.`;
  if (DOUBLE_PUNCTUATION.test(value)) return `${field} no puede tener dos signos seguidos.`;
  if (REPEATED_CHAR.test(value))
    return `${field} no puede repetir la misma letra 3 veces seguidas.`;
  return '';
}

/** Texto libre (descripciones): sin símbolos de código ni caracteres invisibles. */
export function sanitizeFreeText(raw: string) {
  return (
    raw
      .replace(/[<>{}[\]\\^`|~$]/g, '')
      // Caracteres invisibles de control, salvo el salto de línea y el tabulador.
      .replace(/[^\P{Cc}\n\t]/gu, '')
      .replace(/([^\p{L}\d\s])\1+/gu, '$1')
      .replace(/(\p{L})\1{2,}/giu, '$1$1')
      .replace(/^\s+/, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
  );
}

export function validateDescription(raw: string, max = 500) {
  const value = raw.trim();
  if (!value) return '';
  if (value.length > max) return `La descripción no puede superar ${max} caracteres.`;
  if (/[<>{}[\]\\^`|~$]/.test(value)) return 'La descripción contiene símbolos no permitidos.';
  if (value.length < 5 || letterCount(value) < 3)
    return 'La descripción es muy corta: escribe al menos unas palabras o déjala vacía.';
  if (REPEATED_CHAR.test(value))
    return 'La descripción no puede repetir el mismo carácter 3 veces seguidas.';
  return '';
}

/** Nombre del documento fiscal de cada país. */
export const taxIdLabel: Record<string, string> = {
  Bolivia: 'NIT',
  Argentina: 'CUIT',
  México: 'RFC',
  Chile: 'RUT',
};

const taxIdExample: Record<string, string> = {
  Bolivia: '1234567019',
  Argentina: '20-12345678-6',
  México: 'ABC010203XY1',
  Chile: '12.345.678-5',
};
export const taxIdPlaceholder = (country: string) => `Ej. ${taxIdExample[country] ?? ''}`;

function validCuit(digits: string) {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((total, weight, index) => total + weight * Number(digits[index]), 0);
  const check = 11 - (sum % 11);
  return (check === 11 ? 0 : check === 10 ? 9 : check) === Number(digits[10]);
}

function validRut(body: string, verifier: string) {
  let sum = 0;
  let factor = 2;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const check = 11 - (sum % 11);
  return (check === 11 ? '0' : check === 10 ? 'K' : String(check)) === verifier;
}

/** Documento fiscal opcional, con el formato (y dígito verificador) de cada país. */
/** Números claramente inventados: empiezan con 0, son todos iguales o repiten un dígito 6 veces. */
function fakeDigits(digits: string) {
  if (digits.startsWith('0')) return 'no puede empezar con 0.';
  if (/^(\d)\1+$/.test(digits)) return 'no puede tener todos los números iguales.';
  if (/(\d)\1{5}/.test(digits)) return 'no parece real: repite el mismo número demasiadas veces.';
  return '';
}

// Primeros dos dígitos que usa AFIP: personas (20, 23, 24, 27) y empresas (30, 33, 34).
const CUIT_TYPES = ['20', '23', '24', '27', '30', '33', '34'];

/** Deja escribir solo los caracteres que usa el documento fiscal de cada país. */
export function sanitizeTaxId(raw: string, country: string) {
  const value = raw.toUpperCase().replace(/\s/g, '');
  if (country === 'Bolivia') return value.replace(/\D/g, '').slice(0, 12);
  if (country === 'Argentina') return value.replace(/[^\d-]/g, '').slice(0, 13);
  if (country === 'México') return value.replace(/[^A-ZÑ&\d]/g, '').slice(0, 13);
  if (country === 'Chile') return value.replace(/[^\d.K-]/g, '').slice(0, 12);
  return value.slice(0, 20);
}

/** Documento fiscal opcional, con el formato (y dígito verificador) de cada país. */
export function validateTaxId(raw: string, country: string) {
  const value = raw.trim().toUpperCase();
  if (!value) return '';
  const label = taxIdLabel[country] ?? 'El documento';
  if (country === 'Bolivia') {
    if (!/^\d{7,12}$/.test(value)) return `El ${label} debe tener entre 7 y 12 números.`;
    const fake = fakeDigits(value);
    return fake ? `El ${label} ${fake}` : '';
  }
  if (country === 'Argentina') {
    const digits = value.replace(/-/g, '');
    if (!/^\d{11}$/.test(digits)) return `El ${label} debe tener 11 números (ej. 20-12345678-6).`;
    if (!CUIT_TYPES.includes(digits.slice(0, 2)))
      return `El ${label} debe empezar con 20, 23, 24, 27, 30, 33 o 34.`;
    // El número de documento del medio no puede ser de relleno (ej. 20-00000000-1).
    if (fakeDigits(digits.slice(2, 10)))
      return `El ${label} no parece real: revisa el número de documento del medio.`;
    return validCuit(digits) ? '' : `El ${label} no es válido: revisa el último dígito.`;
  }
  if (country === 'México') {
    const match = /^[A-ZÑ&]{3,4}(\d{2})(\d{2})(\d{2})[A-Z\d]{3}$/.exec(value);
    if (!match) return `El ${label} debe tener 12 o 13 caracteres (ej. ABC010203XY1).`;
    const [, , month, day] = match.map(Number);
    if (month < 1 || month > 12 || day < 1 || day > 31)
      return `El ${label} tiene una fecha no válida (los 6 números son AAMMDD).`;
    return '';
  }
  if (country === 'Chile') {
    const match = /^(\d{7,8})-?([\dK])$/.exec(value.replace(/\./g, ''));
    if (!match) return `El ${label} debe tener el formato 12.345.678-5.`;
    const fake = fakeDigits(match[1]);
    if (fake) return `El ${label} ${fake}`;
    return validRut(match[1], match[2])
      ? ''
      : `El ${label} no es válido: revisa el dígito verificador.`;
  }
  return '';
}

export function validateSurface(raw: string) {
  const value = raw.trim().replace(/\.$/, '');
  if (!value) return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'La superficie debe ser un número.';
  if (number <= 0) return 'La superficie debe ser mayor a 0.';
  if (number > 1_000_000) return 'La superficie no puede superar 1.000.000 hectáreas.';
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'La superficie admite hasta 2 decimales.';
  return '';
}

// La edición admite un decimal incompleto mientras se escribe, por ejemplo «12.».
export function validateRanchSurface(value: string, editing = false) {
  if (!value) return '';
  if (!/^\d+(\.\d*)?$/.test(value))
    return 'Usa solo números y un separador decimal, sin espacios ni signos.';

  const [integer = '', fraction] = value.split('.');
  if (Number(value) > 1_000_000) return 'La superficie no puede superar 1.000.000 hectáreas.';
  if (integer.length > 7) return 'Usa hasta 7 cifras antes del separador decimal.';
  if (fraction !== undefined && (fraction.length > 2 || (!editing && !fraction)))
    return 'Ingresa hasta 2 cifras después del separador decimal.';
  if (!editing && Number(value) <= 0) return 'La superficie debe ser mayor a 0.';
  return '';
}

export function validateOrganization(data: FormData): FieldErrors {
  const text = (name: string) => String(data.get(name) ?? '');
  const country = text('country');
  return {
    organizationName: validateBusinessName(
      text('organizationName'),
      'El nombre de la organización',
    ),
    taxId: validateTaxId(text('taxId'), country),
    ranchName: validateBusinessName(text('ranchName'), 'El nombre del rancho'),
    department: text('department') ? '' : 'Selecciona el departamento, estado o provincia.',
    city: text('city') ? '' : 'Selecciona la ciudad o municipio.',
    surface: validateSurface(text('surface')),
  };
}

export function validateZone(data: FormData, existingNames: string[]): FieldErrors {
  const name = String(data.get('name') ?? '');
  const capacity = String(data.get('capacity') ?? '').trim();
  const description = String(data.get('description') ?? '').trim();
  const taken = existingNames.some(
    (existing) => existing.trim().toLowerCase() === name.trim().replace(/\s+/g, ' ').toLowerCase(),
  );
  return {
    name:
      validateBusinessName(name, 'El nombre de la zona') ||
      (taken ? 'Ya agregaste una zona con ese nombre.' : ''),
    capacity:
      capacity && (!/^\d+$/.test(capacity) || Number(capacity) < 1 || Number(capacity) > 100_000)
        ? 'La capacidad debe ser un número entero entre 1 y 100.000.'
        : '',
    description: validateDescription(description),
  };
}

const IDENTIFIER = /^[A-Z\d]+(?:[/-][A-Z\d]+)*$/;

/**
 * Código o caravana mientras se escribe: mayúsculas, solo letras, números, / y -, sin empezar
 * con signo ni dos signos seguidos, hasta 20 caracteres. Los números pueden repetirse ("4444").
 */
export function sanitizeIdentifier(raw: string) {
  return raw
    .toUpperCase()
    .replace(/[^A-Z\d/-]/g, '')
    .replace(/^[/-]+/, '')
    .replace(/([/-])[/-]+/g, '$1')
    .slice(0, 20);
}

function validateEarTag(raw: string, taken: string[]) {
  const field = 'La caravana';
  const value = raw.trim().toUpperCase();
  if (!value) return `${field} es obligatoria.`;
  if (value.length < 2) return `${field} debe tener al menos 2 caracteres.`;
  if (value.length > 20) return `${field} no puede superar 20 caracteres.`;
  if (!/^[A-Z\d/-]+$/.test(value)) return `${field} solo puede contener letras, números, / y -.`;
  if (!IDENTIFIER.test(value))
    return `${field} no puede empezar ni terminar con / o -, ni tener dos seguidos.`;
  if (!/\d/.test(value)) return `${field} debe incluir al menos un número.`;
  if (taken.includes(value)) return 'Ya agregaste un animal con esa caravana.';
  return '';
}

export { oldestBirthDate } from './birth-date';

export function validateAnimal(
  data: FormData,
  existing: Array<{ earTag: string }>,
): FieldErrors {
  const text = (name: string) => String(data.get(name) ?? '').trim();
  const youngLimit = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  const birthDate = text('birthDate');
  const weight = text('initialWeight');
  const value = text('estimatedValue');
  const earTag = validateEarTag(
    text('earTag'),
    existing.map((animal) => animal.earTag.toUpperCase()),
  );
  return {
    earTag,
    breed: text('breed') ? '' : 'Selecciona la raza.',
    birthDate: validateBirthDate(birthDate),
    initialWeight: !weight
      ? ''
      : Number(weight) < 10 || Number(weight) > 2000
        ? 'El peso debe estar entre 10 y 2000 kg.'
        : birthDate && birthDate > youngLimit && Number(weight) > 150
          ? 'Un ternero de menos de 2 meses no suele pesar más de 150 kg. Revisa el peso o la fecha.'
          : '',
    estimatedValue:
      value && (Number(value) < 0 || Number(value) > 9_999_999_999)
        ? 'El valor estimado no puede ser negativo ni tan alto.'
        : '',
  };
}

export function validateCollaborator(raw: string, ownerEmail: string, existing: string[]): string {
  const email = raw.trim().toLowerCase();
  const emailError = validateEmail(email);
  if (emailError) return emailError;
  if (email === ownerEmail.toLowerCase()) return 'No puedes invitarte a ti mismo.';
  if (existing.includes(email)) return 'Ese colaborador ya está en la lista.';
  return '';
}

export const hasErrors = (errors: FieldErrors) => Object.values(errors).some(Boolean);

/**
 * Deja solo un número decimal válido mientras se escribe: dígitos y un único punto (la coma se
 * convierte en punto), sin signos, con `decimals` decimales como máximo.
 */
export function sanitizeDecimal(raw: string, decimals = 2, maxIntegerDigits = 10) {
  const cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const [integer = '', ...rest] = cleaned.split('.');
  const whole = integer.replace(/^0+(?=\d)/, '').slice(0, maxIntegerDigits);
  if (!rest.length || decimals === 0) return whole;
  return `${whole || '0'}.${rest.join('').slice(0, decimals)}`;
}

/** Deja solo dígitos (sin signos ni decimales) mientras se escribe. */
export const sanitizeInteger = (raw: string, maxDigits = 6) =>
  raw
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, maxDigits);
