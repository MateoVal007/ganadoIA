import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { sessionService } from '../services/session.service.js';
import { AppError } from '../errors/app-error.js';

export interface AccessTokenPayload extends jwt.JwtPayload {
  sub: string;
  email: string;
  purpose: 'access';
  iat: number;
  exp: number;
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
const sessionMiddleware =
  (allowFirstAccess: boolean): RequestHandler =>
  async (request, _response, next) => {
    const token = bearerToken(request);
    if (!token) throw new AppError(401, 'Debes iniciar sesión.');

    let payload: AccessTokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ['HS256'],
      }) as AccessTokenPayload;
      if (
        payload.purpose !== 'access' ||
        !/^[1-9]\d*$/.test(payload.sub) ||
        !Number.isSafeInteger(Number(payload.sub)) ||
        typeof payload.iat !== 'number' ||
        typeof payload.exp !== 'number'
      ) {
        throw new Error('Invalid token purpose');
      }
    } catch {
      throw new AppError(401, 'La sesión no es válida o ha expirado.', 'SESSION_INVALID');
    }
    // Sesiones abiertas antes de un cambio de contraseña (salvo la del dispositivo que lo hizo).
    await sessionService.assertAccess(
      Number(payload.sub),
      token,
      payload.iat,
      payload.version,
      allowFirstAccess,
    );
    request.auth = payload;
    next();
  };

export const authenticate = sessionMiddleware(false);
export const authenticateFirstAccess = sessionMiddleware(true);
