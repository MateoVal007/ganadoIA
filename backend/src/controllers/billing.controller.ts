import { env } from '../config/env.js';
import type { RequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';
import { billingService } from '../services/billing.service.js';
import {
  changePlanSchema,
  refreshSchema,
  renewSchema,
  trialSchema,
} from '../validators/billing.schemas.js';
import { billingReturnView } from '../views/billing-return.view.js';
import { jsonView } from '../views/json.view.js';

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const billingController = {
  /** Se monta antes de express.json(): Stripe firma el cuerpo exacto que envía. */
  webhook: (async (request, response) => {
    await billingService.handleWebhook(request.body as Buffer, request.header('stripe-signature'));
    jsonView(response, { received: true });
  }) satisfies RequestHandler,

  returnPage: ((request, response) => {
    billingReturnView(response, request.query.estado === 'pagado');
  }) satisfies RequestHandler,

  access: (async (request, response) => {
    jsonView(response, await billingService.access(userId(request)));
  }) satisfies RequestHandler,

  renew: (async (request, response) => {
    const input = renewSchema.parse(request.body);
    jsonView(
      response,
      await billingService.renew(userId(request), input.planCode, input.billingPeriod),
    );
  }) satisfies RequestHandler,

  renewLink: (async (request, response) => {
    const input = renewSchema.parse(request.body);
    const origin =
      env.API_PUBLIC_URL ??
      env.RENDER_EXTERNAL_URL ??
      (env.NODE_ENV === 'production' ? undefined : `http://localhost:${env.PORT}`);
    if (!origin || (env.NODE_ENV === 'production' && new URL(origin).protocol !== 'https:'))
      throw new AppError(503, 'La URL de retorno de pagos aún no está configurada.');
    const returnUrl = new URL('/api/billing/return', origin).href;
    jsonView(
      response,
      await billingService.renewLink(
        userId(request),
        input.planCode,
        input.billingPeriod,
        returnUrl,
      ),
    );
  }) satisfies RequestHandler,

  config: ((_request, response) => {
    jsonView(response, billingService.config());
  }) satisfies RequestHandler,

  status: (async (request, response) => {
    jsonView(response, await billingService.status(userId(request)));
  }) satisfies RequestHandler,

  startTrial: (async (request, response) => {
    jsonView(
      response,
      await billingService.startTrial(
        userId(request),
        trialSchema.parse(request.body).billingPeriod,
      ),
    );
  }) satisfies RequestHandler,

  changePlanLink: (async (request, response) => {
    const input = changePlanSchema.parse(request.body);
    jsonView(
      response,
      await billingService.changePlanLink(userId(request), input.planCode, input.billingPeriod),
    );
  }) satisfies RequestHandler,

  changePlan: (async (request, response) => {
    const input = changePlanSchema.parse(request.body);
    jsonView(
      response,
      await billingService.changePlan(userId(request), input.planCode, input.billingPeriod),
    );
  }) satisfies RequestHandler,

  refresh: (async (request, response) => {
    const input = refreshSchema.parse(request.body);
    jsonView(
      response,
      await billingService.refresh(userId(request), input.setupIntentId, input.paymentIntentId),
    );
  }) satisfies RequestHandler,

  portal: (async (request, response) => {
    jsonView(response, await billingService.portal(userId(request)));
  }) satisfies RequestHandler,
};
