import { Router } from 'express';
import { chatController } from '../controllers/chat.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireActiveSubscription } from '../modules/subscriptions/subscription-access.js';

export const chatRouter = Router();
chatRouter.use(authenticate, requireActiveSubscription);
chatRouter.get('/', asyncHandler(chatController.conversation));
chatRouter.delete('/', asyncHandler(chatController.clear));
chatRouter.post('/messages', asyncHandler(chatController.ask));
chatRouter.post('/messages/:id/derive', asyncHandler(chatController.derive));
chatRouter.get('/derivations', asyncHandler(chatController.inbox));
chatRouter.post('/derivations/:id/answer', asyncHandler(chatController.answer));
