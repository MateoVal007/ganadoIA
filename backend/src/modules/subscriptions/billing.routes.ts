import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authenticate.js';
import { AppError } from '../../middleware/error-handler.js';
import { jsonView } from '../../views/json.view.js';
import { billingService } from './billing.service.js';

// Los planes los crea el administrador: cualquier código con el formato válido.
const planCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_]{2,60}$/, 'El plan seleccionado no es válido.');
const periodSchema = z.enum(['MONTHLY', 'ANNUAL']).default('MONTHLY');
const trialSchema = z.object({ billingPeriod: periodSchema });
const changePlanSchema = z.object({
  planCode: planCodeSchema,
  billingPeriod: periodSchema,
});
const renewSchema = z.object({
  planCode: planCodeSchema,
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

// Página a la que vuelve Stripe tras pagar desde el navegador del teléfono.
const returnPage = (paid: boolean) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GanadoIA</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;box-sizing:border-box;
font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#f4f7f5;color:#14211b}
main{max-width:420px;padding:28px;border:1px solid #dfe7e2;border-radius:16px;background:#fff;text-align:center;
box-shadow:0 10px 30px rgba(10,55,37,.08)}
h1{margin:0 0 8px;font-size:22px;color:${paid ? '#0d4430' : '#14211b'}}p{margin:0;color:#5b6b63;line-height:1.5}
</style></head><body><main>
<h1>${paid ? 'Pago recibido' : 'Pago cancelado'}</h1>
<p>${paid ? 'Tu suscripción se está reactivando. Vuelve a la app GanadoIA para continuar.' : 'No se realizó ningún cobro. Vuelve a la app GanadoIA para intentarlo de nuevo.'}</p>
</main></body></html>`;

export const billingRouter = Router();
billingRouter.get('/return', (request, response) => {
  response.type('html').send(returnPage(request.query.estado === 'pagado'));
});
billingRouter.get(
  '/access',
  authenticate,
  asyncHandler(async (request, response) =>
    jsonView(response, await billingService.access(userId(request))),
  ),
);
billingRouter.post(
  '/renew',
  authenticate,
  asyncHandler(async (request, response) => {
    const input = renewSchema.parse(request.body);
    jsonView(
      response,
      await billingService.renew(userId(request), input.planCode, input.billingPeriod),
    );
  }),
);
billingRouter.post(
  '/renew-link',
  authenticate,
  asyncHandler(async (request, response) => {
    const input = renewSchema.parse(request.body);
    const returnUrl = `${request.protocol}://${request.get('host')}${request.baseUrl}/return`;
    jsonView(
      response,
      await billingService.renewLink(
        userId(request),
        input.planCode,
        input.billingPeriod,
        returnUrl,
      ),
    );
  }),
);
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
  '/change-plan-link',
  authenticate,
  asyncHandler(async (request, response) => {
    const input = changePlanSchema.parse(request.body);
    jsonView(
      response,
      await billingService.changePlanLink(userId(request), input.planCode, input.billingPeriod),
    );
  }),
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
