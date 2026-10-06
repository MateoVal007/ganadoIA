import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/error-handler.js';
import { platformAdminRepository } from '../models/platform-admin.model.js';
import { jsonView } from '../views/json.view.js';

const planSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional(),
  // No hay planes gratuitos; Stripe no cobra montos menores a 0,50 USD.
  monthlyPrice: z.number().min(0.5, 'El precio mensual debe ser de al menos 0,50 USD.'),
  annualPrice: z.number().min(0.5, 'El precio anual debe ser de al menos 0,50 USD.'),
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
const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};
const supportAgentSchema = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(190),
  password: z.string().min(8).max(128),
});

export const platformAdminController = {
  data: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.data(userId(request)),
    )) satisfies RequestHandler,
  createPlan: (async (request, response) =>
    response
      .status(201)
      .json(
        await platformAdminRepository.savePlan(
          userId(request),
          null,
          planSchema.parse(request.body),
        ),
      )) satisfies RequestHandler,
  updatePlan: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.savePlan(
        userId(request),
        z.coerce.number().int().positive().parse(request.params.id),
        planSchema.parse(request.body),
      ),
    )) satisfies RequestHandler,
  restorePlan: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.restorePlan(
        userId(request),
        z.coerce.number().int().positive().parse(request.params.id),
      ),
    )) satisfies RequestHandler,
  archivePlan: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.archivePlan(
        userId(request),
        z.coerce.number().int().positive().parse(request.params.id),
      ),
    )) satisfies RequestHandler,
  createSupportAgent: (async (request, response) =>
    response
      .status(201)
      .json(
        await platformAdminRepository.createSupportAgent(
          userId(request),
          supportAgentSchema.parse(request.body),
        ),
      )) satisfies RequestHandler,
};
