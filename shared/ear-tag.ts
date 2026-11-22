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

export function validateEarTag(raw: string, taken: string[] = []) {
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
