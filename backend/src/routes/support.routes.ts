import { Router } from 'express';
import { supportController } from '../controllers/support.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';

export const supportRouter = Router();
supportRouter.use(authenticate);
supportRouter.get('/tickets', asyncHandler(supportController.tickets));
supportRouter.post('/tickets', asyncHandler(supportController.create));
supportRouter.get('/tickets/:id/messages', asyncHandler(supportController.messages));
supportRouter.post('/tickets/:id/messages', asyncHandler(supportController.sendMessage));
supportRouter.post('/tickets/:id/accept', asyncHandler(supportController.accept));
supportRouter.post('/tickets/:id/close', asyncHandler(supportController.close));
supportRouter.delete('/tickets/:id', asyncHandler(supportController.remove));
