import { Router } from 'express';
import { chatController } from '../controllers/chat.controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { byUser, rateLimit } from '../middleware/rate-limit.js';
import { requireActiveSubscription } from '../middleware/require-active-subscription.js';

// Cada pregunta consume la API de Gemini: limita ráfagas por usuario además del cupo mensual.
const askLimit = rateLimit({
  windowMs: 60_000,
  max: 15,
  key: byUser,
  message: 'Estás enviando preguntas muy rápido. Espera un minuto.',
});

export const chatRouter = Router();
chatRouter.use(authenticate, requireActiveSubscription);
chatRouter.get('/', asyncHandler(chatController.conversation));
chatRouter.delete('/', asyncHandler(chatController.clear));
chatRouter.post('/messages', askLimit, asyncHandler(chatController.ask));
chatRouter.post('/messages/:id/derive', asyncHandler(chatController.derive));
chatRouter.get('/derivations', asyncHandler(chatController.inbox));
chatRouter.post('/derivations/:id/answer', asyncHandler(chatController.answer));
