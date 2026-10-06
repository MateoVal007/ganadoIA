import { Router } from 'express';
import { platformAdminController } from '../controllers/platform-admin.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';

export const platformAdminRouter = Router();
platformAdminRouter.use(authenticate);
platformAdminRouter.get('/data', asyncHandler(platformAdminController.data));
platformAdminRouter.post('/plans', asyncHandler(platformAdminController.createPlan));
platformAdminRouter.put('/plans/:id', asyncHandler(platformAdminController.updatePlan));
platformAdminRouter.delete('/plans/:id', asyncHandler(platformAdminController.archivePlan));
platformAdminRouter.post('/plans/:id/restore', asyncHandler(platformAdminController.restorePlan));
platformAdminRouter.post(
  '/support-agents',
  asyncHandler(platformAdminController.createSupportAgent),
);
