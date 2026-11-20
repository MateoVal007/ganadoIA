import type { RequestHandler } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { OwnerDataError, ownerDashboardRepository } from '../models/owner-dashboard.model.js';
import { jsonView } from '../views/json.view.js';
import { z } from 'zod';
import { collaboratorService } from '../services/collaborator.service.js';
import { roleActionsService } from '../services/role-actions.service.js';
import {
  animalLifecycleSchema,
  animalsSchema,
  feedingPlanSchema,
  fieldReportSchema,
  financeSchema,
  inventorySchema,
  invitationResponseSchema,
  invitationSchema,
  movementSchema,
  planChangeSchema,
  planCountrySchema,
  profileSchema,
  ranchId,
  ranchSchema,
  ranchUpdateSchema,
  recordSchemas,
  treatmentSchema,
  vaccinationSchema,
  veterinaryCompletionSchema,
  weightSchema,
  weightUpdateSchema,
  zoneSchema,
} from '../validators/owner-dashboard.schemas.js';

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const ownerDashboardController = {
  createMovement: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createMovement(userId(request), movementSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  updateProfile: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.updateProfile(userId(request), profileSchema.parse(request.body)),
    )) satisfies RequestHandler,
  updateRecord: (async (request, response) => {
    const entity = z
      .enum([
        'animals',
        'zones',
        'ranches',
        'fieldReports',
        'vaccinations',
        'treatments',
        'finances',
        'inventory',
        'feeding',
      ])
      .parse(request.params.entity);
    const id = ranchId.parse(request.params.id);
    if (entity === 'ranches') {
      jsonView(
        response,
        await roleActionsService.updateRanch(
          userId(request),
          id,
          ranchUpdateSchema.parse(request.body),
        ),
      );
      return;
    }
    const input = recordSchemas[entity].parse(request.body);
    jsonView(response, await roleActionsService.updateRecord(userId(request), entity, id, input));
  }) satisfies RequestHandler,
  plans: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.plans(planCountrySchema.parse(request.query.country)),
    )) satisfies RequestHandler,
  data: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.data(
        userId(request),
        ranchId.optional().parse(request.query.ranchId),
        request.lockedOrganizationIds,
      ),
    )) satisfies RequestHandler,
  notifications: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.notifications(userId(request)),
    )) satisfies RequestHandler,
  markNotificationsRead: (async (request, response) => {
    await ownerDashboardRepository.markNotificationsRead(userId(request));
    jsonView(response, { message: 'Notificaciones marcadas como leídas.' });
  }) satisfies RequestHandler,
  changePlan: (async (request, response) => {
    const input = planChangeSchema.parse(request.body);
    try {
      jsonView(
        response,
        await ownerDashboardRepository.changePlan(
          userId(request),
          input.planCode,
          input.billingPeriod,
          input.ranchId,
        ),
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(error.statusCode, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
  createAnimals: (async (request, response) => {
    const input = animalsSchema.parse(request.body);
    try {
      jsonView(
        response,
        await ownerDashboardRepository.createAnimals(userId(request), input.animals, input.ranchId),
        201,
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(error.statusCode, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
  deleteAnimal: (async (request, response) => {
    const input = animalLifecycleSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.deleteAnimal(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  markAnimalSold: (async (request, response) => {
    const input = animalLifecycleSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.markAnimalSold(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  createZone: (async (request, response) => {
    try {
      jsonView(
        response,
        await ownerDashboardRepository.createZone(
          userId(request),
          zoneSchema.extend({ ranchId: z.number().int().positive() }).parse(request.body),
        ),
        201,
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(error.statusCode, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
  inviteCollaborator: (async (request, response) => {
    jsonView(
      response,
      await collaboratorService.invite(userId(request), invitationSchema.parse(request.body)),
      201,
    );
  }) satisfies RequestHandler,
  removeCollaborator: (async (request, response) => {
    jsonView(
      response,
      await collaboratorService.remove(userId(request), ranchId.parse(request.params.id)),
    );
  }) satisfies RequestHandler,
  respondInvitation: (async (request, response) => {
    const input = invitationResponseSchema.parse(request.body);
    jsonView(
      response,
      await collaboratorService.respond(
        userId(request),
        ranchId.parse(request.params.id),
        input.accept,
      ),
    );
  }) satisfies RequestHandler,
  createWeight: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createWeight(userId(request), weightSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  updateWeight: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.updateWeight(
        userId(request),
        ranchId.parse(request.params.id),
        weightUpdateSchema.parse(request.body),
      ),
    )) satisfies RequestHandler,
  createVaccination: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createVaccination(
        userId(request),
        vaccinationSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  createTreatment: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createTreatment(
        userId(request),
        treatmentSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  completeVaccination: (async (request, response) => {
    const input = veterinaryCompletionSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.completeVaccination(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  completeTreatment: (async (request, response) => {
    const input = veterinaryCompletionSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.completeTreatment(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  createFinance: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createFinance(userId(request), financeSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  createInventory: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createInventory(
        userId(request),
        inventorySchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  createRanch: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createRanch(userId(request), ranchSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  createFieldReport: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createFieldReport(
        userId(request),
        fieldReportSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  createFeedingPlan: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createFeedingPlan(
        userId(request),
        feedingPlanSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  updateFeedingPlan: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.updateFeedingPlan(
        userId(request),
        ranchId.parse(request.params.id),
        feedingPlanSchema.parse(request.body),
      ),
    )) satisfies RequestHandler,
};
