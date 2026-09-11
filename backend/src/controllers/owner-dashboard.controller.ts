import type { RequestHandler } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { ownerDashboardRepository } from '../models/owner-dashboard.model.js';
import { jsonView } from '../views/json.view.js';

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
};
