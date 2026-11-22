import { z } from 'zod';
import { personName, newAccountEmail, password } from './auth.schemas.js';
import { monetaryValue, recordName } from './record-validation.js';

export const planSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,60}$/, 'Usa letras, números o guion bajo en el código del plan.'),
  name: recordName(100),
  description: z.string().trim().max(2000).optional(),
  // No hay planes gratuitos; Stripe no cobra montos menores a 0,50 USD.
  monthlyPrice: monetaryValue.min(0.5, 'El precio mensual debe ser de al menos 0,50 USD.'),
  annualPrice: monetaryValue.min(0.5, 'El precio anual debe ser de al menos 0,50 USD.'),
  currency: z.literal('USD'),
  trialDays: z.number().int().nonnegative().max(365),
  recommended: z.boolean(),
  cardColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'El color de la tarjeta no es válido.')
    .transform((value) => value.toLowerCase()),
  cardMetallic: z.boolean(),
  limits: z.object({
    MEMBERS: z.number().int().min(-1),
    RANCHES: z.number().int().min(-1),
    ANIMALS: z.number().int().min(-1),
    AI_QUERIES: z.number().int().min(-1),
  }),
});

export const supportAgentSchema = z.object({
  firstName: personName('El nombre'),
  lastName: personName('El apellido'),
  email: newAccountEmail,
  password,
});

export type AdminPlan = z.infer<typeof planSchema>;
