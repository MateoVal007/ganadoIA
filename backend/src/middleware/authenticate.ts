import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { sessionService } from '../services/session.service.js';
import { AppError } from './error-handler.js';

export interface AccessTokenPayload extends jwt.JwtPayload {
  sub: string;
  email: string;
  purpose: 'access';
}

declare global {
  // Express requires namespace merging to extend Request.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AccessTokenPayload;
    }
  }
}

/** Token de sesión enviado en la cabecera Authorization (o null). */
export const bearerToken = (request: Parameters<RequestHandler>[0]) => {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  return scheme === 'Bearer' && token ? token : null;
};

// Express 5 envía a next() el error de un middleware async rechazado.
export const authenticate: RequestHandler = async (request, _response, next) => {
  const token = bearerToken(request);
  if (!token) throw new AppError(401, 'Debes iniciar sesión.');

  let payload: AccessTokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    }) as AccessTokenPayload;
    if (payload.purpose !== 'access' || !payload.sub) {
      throw new Error('Invalid token purpose');
    }
  } catch {
    throw new AppError(401, 'La sesión no es válida o ha expirado.');
  }
  // Sesiones abiertas antes de un cambio de contraseña (salvo la del dispositivo que lo hizo).
  if (await sessionService.isRevoked(Number(payload.sub), payload.iat, token))
    throw new AppError(401, 'La sesión no es válida o ha expirado.');
  request.auth = payload;
  next();
};
