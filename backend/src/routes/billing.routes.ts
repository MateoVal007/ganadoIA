import { Router } from 'express';
import { billingController } from '../controllers/billing.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';

/** Se monta en app.ts antes de express.json(): Stripe firma el cuerpo exacto que envía. */
export const billingWebhookHandler = asyncHandler(billingController.webhook);

export const billingRouter = Router();

billingRouter.get('/return', billingController.returnPage);
billingRouter.get('/access', authenticate, asyncHandler(billingController.access));
billingRouter.post('/renew', authenticate, asyncHandler(billingController.renew));
billingRouter.post('/renew-link', authenticate, asyncHandler(billingController.renewLink));
billingRouter.get('/config', billingController.config);
billingRouter.get('/status', authenticate, asyncHandler(billingController.status));
billingRouter.post('/trial', authenticate, asyncHandler(billingController.startTrial));
billingRouter.post(
  '/change-plan-link',
  authenticate,
  asyncHandler(billingController.changePlanLink),
);
billingRouter.post('/change-plan', authenticate, asyncHandler(billingController.changePlan));
billingRouter.post('/refresh', authenticate, asyncHandler(billingController.refresh));
billingRouter.post('/portal', authenticate, asyncHandler(billingController.portal));
