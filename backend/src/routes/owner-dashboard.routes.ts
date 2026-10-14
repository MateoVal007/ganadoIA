import { Router } from 'express';
import { ownerDashboardController } from '../controllers/owner-dashboard.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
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
  asyncHandler(ownerDashboardController.updateProfile),
);
ownerDashboardRouter.get(
  '/notifications',
  authenticate,
  asyncHandler(ownerDashboardController.notifications),
);
ownerDashboardRouter.post(
  '/notifications/read',
  authenticate,
  asyncHandler(ownerDashboardController.markNotificationsRead),
);
ownerDashboardRouter.post(
  '/subscription/change',
  authenticate,
  asyncHandler(ownerDashboardController.changePlan),
);
ownerDashboardRouter.put(
  '/weights/:id',
  authenticate,
  asyncHandler(ownerDashboardController.updateWeight),
);
ownerDashboardRouter.post('/weights', asyncHandler(ownerDashboardController.createWeight));
ownerDashboardRouter.put(
  '/records/:entity/:id',
  authenticate,
  asyncHandler(ownerDashboardController.updateRecord),
);
ownerDashboardRouter.post(
  '/vaccinations',
  authenticate,
  asyncHandler(ownerDashboardController.createVaccination),
);
ownerDashboardRouter.post(
  '/treatments',
  authenticate,
  asyncHandler(ownerDashboardController.createTreatment),
);
ownerDashboardRouter.post(
  '/vaccinations/:id/complete',
  authenticate,
  asyncHandler(ownerDashboardController.completeVaccination),
);
ownerDashboardRouter.post(
  '/treatments/:id/complete',
  authenticate,
  asyncHandler(ownerDashboardController.completeTreatment),
);
ownerDashboardRouter.post(
  '/finances',
  authenticate,
  asyncHandler(ownerDashboardController.createFinance),
);
ownerDashboardRouter.post(
  '/inventory',
  authenticate,
  asyncHandler(ownerDashboardController.createInventory),
);
ownerDashboardRouter.post(
  '/ranches',
  authenticate,
  asyncHandler(ownerDashboardController.createRanch),
);
ownerDashboardRouter.post(
  '/field-reports',
  authenticate,
  asyncHandler(ownerDashboardController.createFieldReport),
);
ownerDashboardRouter.post(
  '/feeding-plans',
  authenticate,
  asyncHandler(ownerDashboardController.createFeedingPlan),
);
ownerDashboardRouter.put(
  '/feeding-plans/:id',
  authenticate,
  asyncHandler(ownerDashboardController.updateFeedingPlan),
);
ownerDashboardRouter.post(
  '/animals',
  authenticate,
  asyncHandler(ownerDashboardController.createAnimals),
);
ownerDashboardRouter.post(
  '/animals/:id/delete',
  authenticate,
  asyncHandler(ownerDashboardController.deleteAnimal),
);
ownerDashboardRouter.post(
  '/animals/:id/mark-sold',
  authenticate,
  asyncHandler(ownerDashboardController.markAnimalSold),
);
ownerDashboardRouter.post(
  '/zones',
  authenticate,
  asyncHandler(ownerDashboardController.createZone),
);
ownerDashboardRouter.post(
  '/collaborators/invite',
  authenticate,
  asyncHandler(ownerDashboardController.inviteCollaborator),
);
ownerDashboardRouter.post(
  '/collaborators/:id/remove',
  authenticate,
  asyncHandler(ownerDashboardController.removeCollaborator),
);
ownerDashboardRouter.post(
  '/invitations/:id/respond',
  authenticate,
  asyncHandler(ownerDashboardController.respondInvitation),
);
