import { Router } from 'express';
import { ownerDashboardController } from '../controllers/owner-dashboard.controller.js';
import { asyncHandler, idempotentHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireActiveSubscription } from '../middleware/require-active-subscription.js';

export const ownerDashboardRouter = Router();
ownerDashboardRouter.get('/plans', asyncHandler(ownerDashboardController.plans));
// Todo lo que sigue opera sobre el rancho: requiere una suscripción vigente.
ownerDashboardRouter.use(authenticate, requireActiveSubscription);
ownerDashboardRouter.get('/data', asyncHandler(ownerDashboardController.data));
ownerDashboardRouter.put('/profile', idempotentHandler(ownerDashboardController.updateProfile));
ownerDashboardRouter.get('/notifications', asyncHandler(ownerDashboardController.notifications));
ownerDashboardRouter.post(
  '/notifications/read',
  idempotentHandler(ownerDashboardController.markNotificationsRead),
);
ownerDashboardRouter.post(
  '/subscription/change',
  idempotentHandler(ownerDashboardController.changePlan),
);
ownerDashboardRouter.put('/weights/:id', idempotentHandler(ownerDashboardController.updateWeight));
ownerDashboardRouter.post('/weights', idempotentHandler(ownerDashboardController.createWeight));
ownerDashboardRouter.post('/movements', idempotentHandler(ownerDashboardController.createMovement));
ownerDashboardRouter.put(
  '/records/:entity/:id',
  idempotentHandler(ownerDashboardController.updateRecord),
);
ownerDashboardRouter.post(
  '/vaccinations',
  idempotentHandler(ownerDashboardController.createVaccination),
);
ownerDashboardRouter.post(
  '/treatments',
  idempotentHandler(ownerDashboardController.createTreatment),
);
ownerDashboardRouter.post(
  '/vaccinations/:id/complete',
  idempotentHandler(ownerDashboardController.completeVaccination),
);
ownerDashboardRouter.post(
  '/treatments/:id/complete',
  idempotentHandler(ownerDashboardController.completeTreatment),
);
ownerDashboardRouter.post('/finances', idempotentHandler(ownerDashboardController.createFinance));
ownerDashboardRouter.post(
  '/inventory',
  idempotentHandler(ownerDashboardController.createInventory),
);
ownerDashboardRouter.post('/ranches', idempotentHandler(ownerDashboardController.createRanch));
ownerDashboardRouter.post(
  '/field-reports',
  idempotentHandler(ownerDashboardController.createFieldReport),
);
ownerDashboardRouter.post(
  '/feeding-plans',
  idempotentHandler(ownerDashboardController.createFeedingPlan),
);
ownerDashboardRouter.put(
  '/feeding-plans/:id',
  idempotentHandler(ownerDashboardController.updateFeedingPlan),
);
ownerDashboardRouter.post('/animals', idempotentHandler(ownerDashboardController.createAnimals));
ownerDashboardRouter.post(
  '/animals/:id/delete',
  idempotentHandler(ownerDashboardController.deleteAnimal),
);
ownerDashboardRouter.post(
  '/animals/:id/mark-sold',
  idempotentHandler(ownerDashboardController.markAnimalSold),
);
ownerDashboardRouter.post('/zones', idempotentHandler(ownerDashboardController.createZone));
ownerDashboardRouter.post(
  '/collaborators/invite',
  idempotentHandler(ownerDashboardController.inviteCollaborator),
);
ownerDashboardRouter.post(
  '/collaborators/:id/remove',
  idempotentHandler(ownerDashboardController.removeCollaborator),
);
ownerDashboardRouter.post(
  '/invitations/:id/respond',
  idempotentHandler(ownerDashboardController.respondInvitation),
);
