import { Router } from 'express';
import { ownerDashboardController } from '../controllers/owner-dashboard.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';

export const ownerDashboardRouter = Router();
ownerDashboardRouter.get('/plans', asyncHandler(ownerDashboardController.plans));
ownerDashboardRouter.get('/data', authenticate, asyncHandler(ownerDashboardController.data));
ownerDashboardRouter.post(
  '/notifications/read',
  authenticate,
  asyncHandler(ownerDashboardController.markNotificationsRead),
);
ownerDashboardRouter.post(
  '/animals',
  authenticate,
  asyncHandler(ownerDashboardController.createAnimals),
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
