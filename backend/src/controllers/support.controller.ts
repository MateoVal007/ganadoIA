import { recordId } from '../validators/record-validation.js';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { supportRepository } from '../models/support.model.js';
import { jsonView } from '../views/json.view.js';

const uid = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};
const ticketId = (request: Parameters<RequestHandler>[0]) =>
  recordId.parse(request.params.id);
const ticketSchema = z.object({
  ranchId: z.number().int().positive(),
  subject: z.string().trim().min(4).max(180),
  category: z.string().trim().max(80).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  message: z.string().trim().min(5).max(5000),
});
const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) });

export const supportController = {
  tickets: (async (req, res) =>
    jsonView(res, await supportRepository.tickets(uid(req)))) satisfies RequestHandler,
  create: (async (req, res) =>
    res
      .status(201)
      .json(
        await supportRepository.create(uid(req), ticketSchema.parse(req.body)),
      )) satisfies RequestHandler,
  messages: (async (req, res) =>
    jsonView(
      res,
      await supportRepository.messages(uid(req), ticketId(req)),
    )) satisfies RequestHandler,
  sendMessage: (async (req, res) =>
    jsonView(
      res,
      await supportRepository.sendMessage(
        uid(req),
        ticketId(req),
        messageSchema.parse(req.body).message,
      ),
    )) satisfies RequestHandler,
  accept: (async (req, res) =>
    jsonView(
      res,
      await supportRepository.accept(uid(req), ticketId(req)),
    )) satisfies RequestHandler,
  close: (async (req, res) =>
    jsonView(res, await supportRepository.close(uid(req), ticketId(req)))) satisfies RequestHandler,
  remove: (async (req, res) =>
    jsonView(
      res,
      await supportRepository.remove(uid(req), ticketId(req)),
    )) satisfies RequestHandler,
};
