import { recordId } from '../validators/record-validation.js';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { chatService } from '../services/chat.service.js';
import { jsonView } from '../views/json.view.js';

const id = recordId;
const ranchQuery = z.object({ ranchId: id });
const askSchema = z.object({ ranchId: id, message: z.string().trim().min(2).max(1000) });
const ranchBody = z.object({ ranchId: id });
const answerSchema = z.object({ ranchId: id, answer: z.string().trim().min(2).max(2000) });

const uid = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const chatController = {
  conversation: (async (req, res) =>
    jsonView(
      res,
      await chatService.conversation(uid(req), ranchQuery.parse(req.query).ranchId),
    )) satisfies RequestHandler,
  ask: (async (req, res) => {
    const input = askSchema.parse(req.body);
    jsonView(res, await chatService.ask(uid(req), input.ranchId, input.message), 201);
  }) satisfies RequestHandler,
  derive: (async (req, res) =>
    jsonView(
      res,
      await chatService.derive(uid(req), ranchBody.parse(req.body).ranchId, id.parse(req.params.id)),
      201,
    )) satisfies RequestHandler,
  clear: (async (req, res) =>
    jsonView(
      res,
      await chatService.clear(uid(req), ranchQuery.parse(req.query).ranchId),
    )) satisfies RequestHandler,
  inbox: (async (req, res) =>
    jsonView(
      res,
      await chatService.inbox(uid(req), ranchQuery.parse(req.query).ranchId),
    )) satisfies RequestHandler,
  answer: (async (req, res) => {
    const input = answerSchema.parse(req.body);
    jsonView(
      res,
      await chatService.answer(uid(req), input.ranchId, id.parse(req.params.id), input.answer),
    );
  }) satisfies RequestHandler,
};
