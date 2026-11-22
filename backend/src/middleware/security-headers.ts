import type { RequestHandler } from 'express';
import { env } from '../config/env.js';

/**
 * Cabeceras de seguridad básicas para una API JSON (equivalente reducido de helmet, sin
 * añadir dependencias). La página HTML de retorno de Stripe usa estilos en línea, por eso
 * la CSP permite 'unsafe-inline' solo para estilos y bloquea scripts y marcos.
 */
export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  if (env.NODE_ENV === 'production')
    response.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
};
