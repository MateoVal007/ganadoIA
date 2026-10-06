import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { billingWebhookHandler } from './modules/subscriptions/billing.routes.js';
import { apiRouter } from './routes/index.js';

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  // En desarrollo Vite puede tomar otro puerto (5174, 5175…) si 5173 está ocupado.
  const localOrigin = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
  app.use(
    cors({
      origin: (origin, callback) =>
        callback(
          null,
          !origin ||
            origin === env.FRONTEND_URL ||
            (env.NODE_ENV !== 'production' && localOrigin.test(origin)),
        ),
    }),
  );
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
