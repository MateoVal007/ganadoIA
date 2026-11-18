import { Router } from 'express';
import { platformAdminController } from '../controllers/platform-admin.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { byUser, rateLimit } from '../middleware/rate-limit.js';
import { requirePlatformAdmin } from '../middleware/require-platform-admin.js';

// Límite propio del panel admin, más estricto que el general.
const adminLimit = rateLimit({ windowMs: 60_000, max: 120, key: byUser });

export const platformAdminRouter = Router();
platformAdminRouter.use(authenticate, requirePlatformAdmin, adminLimit);
platformAdminRouter.get('/data', asyncHandler(platformAdminController.data));
platformAdminRouter.post('/plans', asyncHandler(platformAdminController.createPlan));
platformAdminRouter.put('/plans/:id', asyncHandler(platformAdminController.updatePlan));
platformAdminRouter.delete('/plans/:id', asyncHandler(platformAdminController.archivePlan));
platformAdminRouter.post('/plans/:id/restore', asyncHandler(platformAdminController.restorePlan));
platformAdminRouter.post(
  '/support-agents',
  asyncHandler(platformAdminController.createSupportAgent),
);
