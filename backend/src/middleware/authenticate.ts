import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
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

export const authenticate: RequestHandler = (request, _response, next) => {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Debes iniciar sesión.');
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    }) as AccessTokenPayload;
    if (payload.purpose !== 'access' || !payload.sub) {
      throw new Error('Invalid token purpose');
    }
    request.auth = payload;
    next();
  } catch {
    throw new AppError(401, 'La sesión no es válida o ha expirado.');
  }
};
