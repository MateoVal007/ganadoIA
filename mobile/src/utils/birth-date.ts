// Copia de frontend/src/utils/birth-date.ts y de backend/src/validators/record-validation.ts;
// si cambias una regla, cámbiala en los tres.

/** Edad máxima creíble de un bovino: pocas reses pasan de los 20 años. */
export const MAX_ANIMAL_AGE_YEARS = 20;

const iso = (date: Date) => date.toISOString().slice(0, 10);

export const todayIso = () => iso(new Date());

/** Fecha de nacimiento más antigua aceptada, en formato AAAA-MM-DD. */
export function oldestBirthDate() {
  const date = new Date();
  date.setFullYear(date.getFullYear() - MAX_ANIMAL_AGE_YEARS);
  return iso(date);
}

/** Valida una fecha de nacimiento AAAA-MM-DD opcional. Devuelve '' si está bien. */
export function validateBirthDate(raw: string) {
  const value = raw.trim();
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = match ? new Date(`${value}T00:00:00Z`) : null;
  // "2024-02-31" se convierte en marzo: si al volver a texto no coincide, la fecha no existe.
  if (!date || Number.isNaN(date.getTime()) || iso(date) !== value)
    return 'La fecha de nacimiento no es válida.';
  if (value > todayIso())
    return 'La fecha de nacimiento no puede estar en el futuro: el animal todavía no nació.';
  if (value < oldestBirthDate())
    return `La fecha de nacimiento no puede ser de hace más de ${MAX_ANIMAL_AGE_YEARS} años.`;
  return '';
}
