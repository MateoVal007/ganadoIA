import type { RequestHandler } from 'express';
import { platformAdminRepository } from '../models/platform-admin.model.js';
import { AppError } from '../errors/app-error.js';

const CACHE_MS = 30_000;
const cache = new Map<number, { admin: boolean; expiresAt: number }>();

/**
 * Candado a nivel de ruta para /api/admin: solo pasa el administrador de plataforma activo.
 * Cada operación del modelo vuelve a comprobarlo (defensa en profundidad).
 */
export const requirePlatformAdmin: RequestHandler = async (request, _response, next) => {
  const userId = Number(request.auth?.sub);
  if (!userId) throw new AppError(401, 'Debes iniciar sesión.');
  let entry = cache.get(userId);
  if (!entry || entry.expiresAt <= Date.now()) {
    entry = {
      admin: await platformAdminRepository.isActiveAdmin(userId),
      expiresAt: Date.now() + CACHE_MS,
    };
    if (cache.size > 5_000) cache.clear();
    cache.set(userId, entry);
  }
  if (!entry.admin) throw new AppError(403, 'No tienes acceso al panel administrativo.');
  next();
};
