import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/error-handler.js';
import { platformAdminRepository } from '../models/platform-admin.model.js';
import { billingService } from '../modules/subscriptions/billing.service.js';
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
const planId = (request: Parameters<RequestHandler>[0]) =>
  z.coerce.number().int().positive().parse(request.params.id);

/** El plan ya quedó guardado: si Stripe falla se avisa en el mensaje en lugar de revertirlo. */
async function syncWithStripe<T extends { message: string }>(
  result: T,
  id: number,
  previousCode?: string | null,
) {
  try {
    if (!(await billingService.syncPlan(id, previousCode))) return result;
    return { ...result, message: `${result.message} Catálogo de Stripe actualizado.` };
  } catch (error) {
    console.error('No se pudo sincronizar el plan con Stripe:', error);
    return {
      ...result,
      message: `${result.message} Pero Stripe no respondió: guárdalo de nuevo para actualizar el catálogo.`,
    };
  }
}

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
  createPlan: (async (request, response) => {
    const saved = await platformAdminRepository.savePlan(
      userId(request),
      null,
      planSchema.parse(request.body),
    );
    response.status(201).json(await syncWithStripe(saved, saved.id));
  }) satisfies RequestHandler,
  updatePlan: (async (request, response) => {
    const saved = await platformAdminRepository.savePlan(
      userId(request),
      planId(request),
      planSchema.parse(request.body),
    );
    jsonView(response, await syncWithStripe(saved, saved.id, saved.previousCode));
  }) satisfies RequestHandler,
  restorePlan: (async (request, response) => {
    const id = planId(request);
    const restored = await platformAdminRepository.restorePlan(userId(request), id);
    jsonView(response, await syncWithStripe(restored, id));
  }) satisfies RequestHandler,
  archivePlan: (async (request, response) => {
    const id = planId(request);
    const archived = await platformAdminRepository.archivePlan(userId(request), id);
    jsonView(response, await syncWithStripe(archived, id, archived.code));
  }) satisfies RequestHandler,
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
