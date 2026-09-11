import type { RequestHandler } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { OwnerDataError, ownerDashboardRepository } from '../models/owner-dashboard.model.js';
import { jsonView } from '../views/json.view.js';
import { z } from 'zod';
import { collaboratorService } from '../services/collaborator.service.js';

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
const zoneSchema = z.object({
  name: z.string().trim().min(2).max(150),
  zoneType: z.enum(['WATER', 'FEEDING', 'CORRAL', 'GRAZING', 'VETERINARY', 'ISOLATION', 'OTHER']),
  capacity: z.number().int().positive().max(100000).optional(),
  description: z.string().trim().max(1000).optional(),
});
const invitationSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  role: z.enum(['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER']),
});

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
  createZone: (async (request, response) => {
    try {
      jsonView(
        response,
        await ownerDashboardRepository.createZone(userId(request), zoneSchema.parse(request.body)),
        201,
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(409, error.message);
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
};
