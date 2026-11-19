import { z } from 'zod';

// Las mismas reglas viven en frontend/src/utils/birth-date.ts; si cambias una, cambia ambas.
/** Edad máxima creíble de un bovino: pocas reses pasan de los 20 años. */
export const MAX_ANIMAL_AGE_YEARS = 20;

const oldestBirthDate = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - MAX_ANIMAL_AGE_YEARS);
  return date.toISOString().slice(0, 10);
};

export const birthDateSchema = z
  .string()
  .date('La fecha de nacimiento no es válida.')
  .refine(
    (value) => value <= new Date().toISOString().slice(0, 10),
    'La fecha de nacimiento no puede estar en el futuro: el animal todavía no nació.',
  )
  .refine(
    (value) => value >= oldestBirthDate(),
    `La fecha de nacimiento no puede ser de hace más de ${MAX_ANIMAL_AGE_YEARS} años.`,
  );
export const monetaryValue = z.number().nonnegative().max(9_999_999_999.99);
export const inventoryQuantity = z.number().nonnegative().max(99_999_999_999.999);
