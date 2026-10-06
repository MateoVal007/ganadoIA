import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authenticate.js';
import { AppError } from '../../middleware/error-handler.js';
import { jsonView } from '../../views/json.view.js';
import { billingService } from './billing.service.js';

const periodSchema = z.enum(['MONTHLY', 'ANNUAL']).default('MONTHLY');
const trialSchema = z.object({ billingPeriod: periodSchema });
const changePlanSchema = z.object({
  planCode: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(['BASIC', 'STANDARD', 'PREMIUM', 'PLATINUM'])),
  billingPeriod: periodSchema,
});
const refreshSchema = z.object({
  setupIntentId: z.string().startsWith('seti_').optional(),
  paymentIntentId: z.string().startsWith('pi_').optional(),
});

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

/** Se monta antes de express.json(): Stripe firma el cuerpo exacto que envía. */
export const billingWebhookHandler = asyncHandler(async (request, response) => {
  await billingService.handleWebhook(request.body as Buffer, request.header('stripe-signature'));
  jsonView(response, { received: true });
});

export const billingRouter = Router();
billingRouter.get('/config', (_request, response) => jsonView(response, billingService.config()));
billingRouter.get(
  '/status',
  authenticate,
  asyncHandler(async (request, response) =>
    jsonView(response, await billingService.status(userId(request))),
  ),
);
billingRouter.post(
  '/trial',
  authenticate,
  asyncHandler(async (request, response) =>
    jsonView(
      response,
      await billingService.startTrial(
        userId(request),
        trialSchema.parse(request.body).billingPeriod,
      ),
    ),
  ),
);
billingRouter.post(
  '/change-plan',
  authenticate,
  asyncHandler(async (request, response) => {
    const input = changePlanSchema.parse(request.body);
    jsonView(
      response,
      await billingService.changePlan(userId(request), input.planCode, input.billingPeriod),
    );
  }),
);
billingRouter.post(
  '/refresh',
  authenticate,
  asyncHandler(async (request, response) =>
    jsonView(
      response,
      await billingService.refresh(
        userId(request),
        refreshSchema.parse(request.body).setupIntentId,
        refreshSchema.parse(request.body).paymentIntentId,
      ),
    ),
  ),
);
billingRouter.post(
  '/portal',
  authenticate,
  asyncHandler(async (request, response) =>
    jsonView(response, await billingService.portal(userId(request))),
  ),
);
