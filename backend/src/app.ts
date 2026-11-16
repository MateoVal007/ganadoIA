import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { compressJson } from './middleware/compression.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { rateLimit } from './middleware/rate-limit.js';
import { securityHeaders } from './middleware/security-headers.js';
import { billingWebhookHandler } from './routes/billing.routes.js';
import { apiRouter } from './routes/index.js';

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  // Render (y cualquier proxy inverso) entrega la IP real en X-Forwarded-For: sin esto todos los
  // clientes compartirían la IP del proxy en el limitador y request.protocol sería siempre http.
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(securityHeaders);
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
  app.use(compressJson);
  // Límite general por IP: corta ráfagas abusivas sin afectar el uso normal de la app.
  app.use('/api', rateLimit({ windowMs: 60_000, max: env.RATE_LIMIT_PER_MINUTE }));
  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
