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
  monthlyPrice: z.number().nonnegative(),
  annualPrice: z.number().nonnegative(),
  currency: z.enum(['BOB', 'MXN', 'USD', 'ARS']),
  trialDays: z.number().int().nonnegative().max(365),
  recommended: z.boolean(),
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
  archivePlan: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.archivePlan(
        userId(request),
        z.coerce.number().int().positive().parse(request.params.id),
      ),
    )) satisfies RequestHandler,
};
