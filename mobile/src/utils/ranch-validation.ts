// Las reglas de nombres también viven en frontend/src/utils/onboarding-validation.ts
// y en backend/src/validators/auth.schemas.ts.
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

// El mismo rango y precisión se comprueban en el formulario web y en la API.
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
