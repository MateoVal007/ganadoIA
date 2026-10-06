import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { chatRouter } from './chat.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import { billingRouter } from '../modules/subscriptions/billing.routes.js';
import { ownerDashboardRouter } from './owner-dashboard.routes.js';
import { platformAdminRouter } from './platform-admin.routes.js';
import { supportRouter } from './support.routes.js';
import { ranchChatRouter } from './ranch-chat.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/billing', billingRouter);
apiRouter.use('/owner', ownerDashboardRouter);
apiRouter.use('/admin', platformAdminRouter);
apiRouter.use('/support', supportRouter);
apiRouter.use('/chat', chatRouter);
apiRouter.use('/ranch-chat', ranchChatRouter);
