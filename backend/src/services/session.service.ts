import { createHash, createHmac } from 'node:crypto';
import { env } from '../config/env.js';
import { authRepository } from '../models/auth.model.js';
import { AppError } from '../errors/app-error.js';

export const passwordVersion = (hash: string) =>
  createHmac('sha256', env.JWT_SECRET).update(hash).digest('hex');
export const sessionHash = (token: string) => createHash('sha256').update(token).digest('hex');

export const sessionService = {
  async assertAccess(
    userId: number,
    token: string,
    issuedAt: number,
    version: unknown,
    allowFirstAccess: boolean,
  ) {
    const tokenHash = sessionHash(token);
    const state = await authRepository.sessionState(userId, tokenHash);
    // Para las sesiones anteriores al versionado se conserva la comprobación por fecha.
    const outdated =
      typeof version === 'string'
        ? version !== passwordVersion(state.passwordHash)
        : state.changedAt !== null && issuedAt <= state.changedAt;
    if (!state.active || state.revoked || (outdated && state.keepHash !== tokenHash))
      throw new AppError(401, 'La sesión no es válida o ha expirado.');
    if (!allowFirstAccess && !state.ready)
      throw new AppError(
        403,
        'Verifica tu correo y cambia la contraseña temporal antes de continuar.',
      );
  },

  async revokeToken(userId: number, token: string, expiresAt: number | undefined) {
    const exp = expiresAt ?? Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
    await authRepository.revokeToken(userId, sessionHash(token), exp);
  },
};
