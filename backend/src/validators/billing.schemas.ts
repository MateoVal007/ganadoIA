import { z } from 'zod';

// Los planes los crea el administrador: cualquier código con el formato válido.
const planCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_]{2,60}$/, 'El plan seleccionado no es válido.');
const periodSchema = z.enum(['MONTHLY', 'ANNUAL']).default('MONTHLY');

export const trialSchema = z.object({ billingPeriod: periodSchema });
export const changePlanSchema = z.object({
  planCode: planCodeSchema,
  billingPeriod: periodSchema,
});
export const renewSchema = z.object({
  planCode: planCodeSchema,
  billingPeriod: periodSchema,
});
export const refreshSchema = z.object({
  setupIntentId: z.string().max(255).regex(/^seti_[A-Za-z0-9]+$/).optional(),
  paymentIntentId: z.string().max(255).regex(/^pi_[A-Za-z0-9]+$/).optional(),
});
