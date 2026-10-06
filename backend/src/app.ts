import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { billingWebhookHandler } from './modules/subscriptions/billing.routes.js';
import { apiRouter } from './routes/index.js';

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: env.FRONTEND_URL }));
  app.post(
    '/api/billing/webhook',
    express.raw({ type: 'application/json' }),
    billingWebhookHandler,
  );
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
