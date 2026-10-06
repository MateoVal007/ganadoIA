import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/error-handler.js';
import { ranchChatService } from '../services/ranch-chat.service.js';
import { jsonView } from '../views/json.view.js';

const id = z.coerce.number().int().positive();
const query = z.object({ ranchId: id });
const sendSchema = z.object({
  ranchId: id,
  recipientId: id,
  message: z.string().trim().min(1, 'Escribe un mensaje.').max(2000),
});
const uid = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const ranchChatController = {
  contacts: (async (request, response) =>
    jsonView(
      response,
      await ranchChatService.contacts(uid(request), query.parse(request.query).ranchId),
    )) satisfies RequestHandler,
  conversation: (async (request, response) =>
    jsonView(
      response,
      await ranchChatService.conversation(
        uid(request),
        query.parse(request.query).ranchId,
        id.parse(request.params.peerUserId),
      ),
    )) satisfies RequestHandler,
  send: (async (request, response) => {
    const input = sendSchema.parse(request.body);
    jsonView(
      response,
      await ranchChatService.send(uid(request), input.ranchId, input.recipientId, input.message),
      201,
    );
  }) satisfies RequestHandler,
  clear: (async (request, response) =>
    jsonView(
      response,
      await ranchChatService.clear(
        uid(request),
        query.parse(request.query).ranchId,
        id.parse(request.params.peerUserId),
      ),
    )) satisfies RequestHandler,
};
