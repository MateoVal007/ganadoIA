import { planSchema, supportAgentSchema } from '../validators/platform-admin.schemas.js';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { platformAdminRepository } from '../models/platform-admin.model.js';
import { planCatalogService } from '../services/plan-catalog.service.js';
import { jsonView } from '../views/json.view.js';

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};
const planId = (request: Parameters<RequestHandler>[0]) =>
  z.coerce.number().int().positive().parse(request.params.id);

export const platformAdminController = {
  data: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.data(userId(request)),
    )) satisfies RequestHandler,
  createPlan: (async (request, response) =>
    jsonView(
      response,
      await planCatalogService.save(userId(request), null, planSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  updatePlan: (async (request, response) =>
    jsonView(
      response,
      await planCatalogService.save(
        userId(request),
        planId(request),
        planSchema.parse(request.body),
      ),
    )) satisfies RequestHandler,
  restorePlan: (async (request, response) =>
    jsonView(
      response,
      await planCatalogService.restore(userId(request), planId(request)),
    )) satisfies RequestHandler,
  archivePlan: (async (request, response) =>
    jsonView(
      response,
      await planCatalogService.archive(userId(request), planId(request)),
    )) satisfies RequestHandler,
  createSupportAgent: (async (request, response) =>
    jsonView(
      response,
      await platformAdminRepository.createSupportAgent(
        userId(request),
        supportAgentSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
};
