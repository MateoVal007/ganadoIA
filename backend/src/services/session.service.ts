import { createHash } from 'node:crypto';
import { authRepository } from '../models/auth.model.js';

interface RevocationState {
  changedAt: number | null;
  keepHash: string | null;
  expiresAt: number;
}

// Evita consultar la base en cada petición. Un cambio de contraseña limpia la entrada al instante
// en esta instancia; en otras instancias se refleja como máximo en CACHE_MS.
const CACHE_MS = 30_000;
const MAX_ENTRIES = 20_000;
const cache = new Map<number, RevocationState>();

/** Huella de una sesión: se guarda el SHA-256, nunca el token. */
export const sessionHash = (token: string) => createHash('sha256').update(token).digest('hex');

async function revocationState(userId: number) {
  const cached = cache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached;
  const state = {
    ...(await authRepository.sessionRevocation(userId)),
    expiresAt: Date.now() + CACHE_MS,
  };
  if (cache.size >= MAX_ENTRIES) cache.clear();
  cache.set(userId, state);
  return state;
}

export const sessionService = {
  /**
   * Una sesión deja de valer si se emitió antes del último cambio de contraseña, salvo que sea la
   * sesión desde la que se hizo el cambio. Las sesiones sin cambios de contraseña siguen igual.
   */
  async isRevoked(userId: number, issuedAt: number | undefined, token: string) {
    const { changedAt, keepHash } = await revocationState(userId);
    if (changedAt === null || issuedAt === undefined) return false;
    if (issuedAt >= Math.floor(changedAt)) return false;
    return keepHash !== sessionHash(token);
  },

  /** Cierra las demás sesiones; keepToken es la sesión que se conserva (null = ninguna). */
  async revokeOtherSessions(userId: number, keepToken: string | null) {
    await authRepository.revokeSessions(
      userId,
      keepToken ? sessionHash(keepToken) : null,
      Math.floor(Date.now() / 1000),
    );
    cache.delete(userId);
  },
};
