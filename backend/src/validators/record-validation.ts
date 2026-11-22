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
export const decimalNumber = (places: number) =>
  z
    .number()
    .refine(
      (value) => Number(value.toFixed(places)) === value,
      `Se admiten hasta ${places} decimales.`,
    );
export const monetaryValue = decimalNumber(2).nonnegative().max(9_999_999_999.99);
export const inventoryQuantity = decimalNumber(3).nonnegative().max(99_999_999_999.999);
export const cattleWeight = decimalNumber(2)
  .min(10, 'El peso debe ser de al menos 10 kg.')
  .max(2000);
export const recordName = (max: number) =>
  z
    .string()
    .trim()
    .min(2)
    .max(max)
    .regex(/\p{L}/u, 'El nombre debe contener letras.')
    .refine((name) => !/[<>\p{C}]/u.test(name), 'El nombre contiene caracteres no permitidos.');
export const recordId = z
  .union([z.number(), z.string().regex(/^[1-9]\d*$/)])
  .transform(Number)
  .pipe(z.number().int().positive());
