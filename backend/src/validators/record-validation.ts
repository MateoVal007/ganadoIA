import { z } from 'zod';

export const birthDateSchema = z
  .string()
  .date()
  .refine(
    (value) => value <= new Date().toISOString().slice(0, 10),
    'La fecha de nacimiento no puede estar en el futuro.',
  );
export const monetaryValue = z.number().nonnegative().max(9_999_999_999.99);
export const inventoryQuantity = z.number().nonnegative().max(99_999_999_999.999);
