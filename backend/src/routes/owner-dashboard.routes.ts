import { Router } from 'express';
import { ownerDashboardController } from '../controllers/owner-dashboard.controller.js';
import { asyncHandler, idempotentHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireActiveSubscription } from '../modules/subscriptions/subscription-access.js';

export const ownerDashboardRouter = Router();
ownerDashboardRouter.get('/plans', asyncHandler(ownerDashboardController.plans));
// Todo lo que sigue opera sobre el rancho: requiere una suscripción vigente.
ownerDashboardRouter.use(authenticate, requireActiveSubscription);
ownerDashboardRouter.get('/data', authenticate, asyncHandler(ownerDashboardController.data));
ownerDashboardRouter.put(
  '/profile',
  authenticate,
  idempotentHandler(ownerDashboardController.updateProfile),
);
ownerDashboardRouter.get(
  '/notifications',
  authenticate,
  asyncHandler(ownerDashboardController.notifications),
);
ownerDashboardRouter.post(
  '/notifications/read',
  authenticate,
  idempotentHandler(ownerDashboardController.markNotificationsRead),
);
ownerDashboardRouter.post(
  '/subscription/change',
  authenticate,
  idempotentHandler(ownerDashboardController.changePlan),
);
ownerDashboardRouter.put(
  '/weights/:id',
  authenticate,
  idempotentHandler(ownerDashboardController.updateWeight),
);
ownerDashboardRouter.post('/weights', idempotentHandler(ownerDashboardController.createWeight));
ownerDashboardRouter.post('/movements', idempotentHandler(ownerDashboardController.createMovement));
ownerDashboardRouter.put(
  '/records/:entity/:id',
  authenticate,
  idempotentHandler(ownerDashboardController.updateRecord),
);
ownerDashboardRouter.post(
  '/vaccinations',
  authenticate,
  idempotentHandler(ownerDashboardController.createVaccination),
);
ownerDashboardRouter.post(
  '/treatments',
  authenticate,
  idempotentHandler(ownerDashboardController.createTreatment),
);
ownerDashboardRouter.post(
  '/vaccinations/:id/complete',
  authenticate,
  idempotentHandler(ownerDashboardController.completeVaccination),
);
ownerDashboardRouter.post(
  '/treatments/:id/complete',
  authenticate,
  idempotentHandler(ownerDashboardController.completeTreatment),
);
ownerDashboardRouter.post(
  '/finances',
  authenticate,
  idempotentHandler(ownerDashboardController.createFinance),
);
ownerDashboardRouter.post(
  '/inventory',
  authenticate,
  idempotentHandler(ownerDashboardController.createInventory),
);
ownerDashboardRouter.post(
  '/ranches',
  authenticate,
  idempotentHandler(ownerDashboardController.createRanch),
);
ownerDashboardRouter.post(
  '/field-reports',
  authenticate,
  idempotentHandler(ownerDashboardController.createFieldReport),
);
ownerDashboardRouter.post(
  '/feeding-plans',
  authenticate,
  idempotentHandler(ownerDashboardController.createFeedingPlan),
);
ownerDashboardRouter.put(
  '/feeding-plans/:id',
  authenticate,
  idempotentHandler(ownerDashboardController.updateFeedingPlan),
);
ownerDashboardRouter.post(
  '/animals',
  authenticate,
  idempotentHandler(ownerDashboardController.createAnimals),
);
ownerDashboardRouter.post(
  '/animals/:id/delete',
  authenticate,
  idempotentHandler(ownerDashboardController.deleteAnimal),
);
ownerDashboardRouter.post(
  '/animals/:id/mark-sold',
  authenticate,
  idempotentHandler(ownerDashboardController.markAnimalSold),
);
ownerDashboardRouter.post(
  '/zones',
  authenticate,
  idempotentHandler(ownerDashboardController.createZone),
);
ownerDashboardRouter.post(
  '/collaborators/invite',
  authenticate,
  idempotentHandler(ownerDashboardController.inviteCollaborator),
);
ownerDashboardRouter.post(
  '/collaborators/:id/remove',
  authenticate,
  idempotentHandler(ownerDashboardController.removeCollaborator),
);
ownerDashboardRouter.post(
  '/invitations/:id/respond',
  authenticate,
  idempotentHandler(ownerDashboardController.respondInvitation),
);
