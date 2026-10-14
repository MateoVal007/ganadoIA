import type { RequestHandler } from 'express';
import { idempotentOperation } from '../services/idempotency.service.js';
import { randomUUID } from 'node:crypto';

export const asyncHandler = (handler: RequestHandler): RequestHandler => {
  return (request, response, next) => {
    Promise.resolve()
      .then(() => handler(request, response, next))
      .catch(next);
  };
};

/** Solo para controladores finales que generan la respuesta JSON de una escritura. */
export const idempotentHandler = (handler: RequestHandler): RequestHandler => {
  return (request, response, next) => {
    const key = request.get('Idempotency-Key') ?? randomUUID();
    if (
      !request.auth?.sub ||
      !request.originalUrl.startsWith('/api/owner/') ||
      request.method === 'GET'
    ) {
      asyncHandler(handler)(request, response, next);
      return;
    }
    const sendJson = response.json.bind(response);
    let body: unknown;
    response.json = (value: unknown) => {
      body = value;
      return response;
    };
    idempotentOperation(
      Number(request.auth.sub),
      key,
      { method: request.method, path: request.originalUrl, body: request.body },
      async () => {
        await handler(request, response, (error) => {
          throw error ?? new Error('Un controlador idempotente no puede delegar con next().');
        });
        return { status: response.statusCode, body };
      },
    )
      .then((result) => {
        response.json = sendJson;
        response.status(result.status).json(result.body);
      })
      .catch((error) => {
        response.json = sendJson;
        next(error);
      });
  };
};
