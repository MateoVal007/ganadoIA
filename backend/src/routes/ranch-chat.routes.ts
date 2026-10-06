import { Router } from 'express';
import { ranchChatController } from '../controllers/ranch-chat.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireActiveSubscription } from '../modules/subscriptions/subscription-access.js';

export const ranchChatRouter = Router();
ranchChatRouter.use(authenticate, requireActiveSubscription);
ranchChatRouter.get('/contacts', asyncHandler(ranchChatController.contacts));
ranchChatRouter.get('/conversations/:peerUserId', asyncHandler(ranchChatController.conversation));
ranchChatRouter.post('/messages', asyncHandler(ranchChatController.send));
ranchChatRouter.delete('/conversations/:peerUserId', asyncHandler(ranchChatController.clear));
