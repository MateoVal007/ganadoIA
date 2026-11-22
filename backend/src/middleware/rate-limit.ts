import type { Request, RequestHandler } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  /** Ventana en milisegundos. */
  windowMs: number;
  /** Peticiones permitidas por clave dentro de la ventana. */
  max: number;
  /** Clave de agrupación; por defecto, la IP del cliente. */
  key?: (request: Request) => string;
  message?: string;
}

const MAX_TRACKED_KEYS = 50_000;

/**
 * Limitador en memoria de ventana fija. Protege los endpoints sensibles (login, códigos,
 * correos, IA) contra fuerza bruta y abuso sin añadir dependencias. Es por instancia: si la
 * API se escala horizontalmente, cada instancia aplica su propio límite.
 */
export const rateLimit = ({
  windowMs,
  max,
  key = (request) => request.ip ?? 'unknown',
  message = 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
}: RateLimitOptions): RequestHandler => {
  const buckets = new Map<string, Bucket>();

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [bucketKey, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(bucketKey);
  }, windowMs);
  sweep.unref();

  return (request, response, next) => {
    const now = Date.now();
    const bucketKey = key(request);
    let bucket = buckets.get(bucketKey);
    if (!bucket || bucket.resetAt <= now) {
      if (!bucket && buckets.size >= MAX_TRACKED_KEYS) {
        response.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
        response.status(429).json({ message, code: 'RATE_LIMITED' });
        return;
      }
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(bucketKey, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, max - bucket.count);
    response.setHeader('RateLimit-Limit', String(max));
    response.setHeader('RateLimit-Remaining', String(remaining));
    response.setHeader('RateLimit-Reset', String(Math.ceil((bucket.resetAt - now) / 1000)));

    if (bucket.count > max) {
      response.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      response.status(429).json({ message, code: 'RATE_LIMITED' });
      return;
    }
    next();
  };
};

const bodyEmail = (request: Request) => {
  const email = (request.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? email.slice(0, 192).trim().toLowerCase() : '';
};

/** Agrupa por IP y correo: frena la fuerza bruta contra una cuenta sin bloquear a toda una red. */
export const byIpAndEmail = (request: Request) =>
  `${request.ip ?? 'unknown'}|${bodyEmail(request)}`;

/** Agrupa por usuario autenticado (o IP si no hay sesión). */
export const byUser = (request: Request) =>
  request.auth?.sub ? `user:${request.auth.sub}` : `ip:${request.ip ?? 'unknown'}`;
