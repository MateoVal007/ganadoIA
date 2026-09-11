import type { RequestHandler } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { OwnerDataError, ownerDashboardRepository } from '../models/owner-dashboard.model.js';
import { jsonView } from '../views/json.view.js';
import { z } from 'zod';

const animalSchema = z.object({
  code: z.string().trim().min(1).max(100),
  name: z.string().trim().max(100).optional(),
  sex: z.enum(['MALE', 'FEMALE']),
  breed: z.string().trim().min(1).max(120),
  birthDate: z.string().date().optional(),
  initialWeight: z.number().positive().max(5000).optional(),
  zoneId: z.number().int().positive().optional(),
  estimatedValue: z.number().nonnegative().optional(),
});
const animalsSchema = z.object({ animals: z.array(animalSchema).min(1).max(1000) });

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const ownerDashboardController = {
  plans: (async (_request, response) =>
    jsonView(response, await ownerDashboardRepository.plans())) satisfies RequestHandler,
  data: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.data(userId(request)),
    )) satisfies RequestHandler,
  markNotificationsRead: (async (request, response) => {
    await ownerDashboardRepository.markNotificationsRead(userId(request));
    jsonView(response, { message: 'Notificaciones marcadas como leídas.' });
  }) satisfies RequestHandler,
  createAnimals: (async (request, response) => {
    const input = animalsSchema.parse(request.body);
    try {
      jsonView(
        response,
        await ownerDashboardRepository.createAnimals(userId(request), input.animals),
        201,
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(409, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
};
