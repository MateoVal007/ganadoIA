import { createHash } from 'node:crypto';
import { authRepository, type SessionState } from '../models/auth.model.js';

// Evita consultar la base en cada petición. Un logout o cambio de contraseña limpia la caché al
// instante en esta instancia; en otras instancias se refleja como máximo en CACHE_MS.
const CACHE_MS = 30_000;
const MAX_ENTRIES = 20_000;
const cache = new Map<string, SessionState & { expiresAt: number }>();

/** Huella de una sesión: se guarda el SHA-256, nunca el token. */
export const sessionHash = (token: string) => createHash('sha256').update(token).digest('hex');

async function sessionState(userId: number, tokenHash: string) {
  const key = `${userId}:${tokenHash}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached;
  const state = {
    ...(await authRepository.sessionState(userId, tokenHash)),
    expiresAt: Date.now() + CACHE_MS,
  };
  if (cache.size >= MAX_ENTRIES) cache.clear();
  cache.set(key, state);
  return state;
}

export const sessionService = {
  /**
   * Una sesión deja de valer si la cuenta ya no está activa (igual que en el login), si se cerró
   * con logout, o si se emitió antes del último cambio de contraseña (salvo la sesión desde la que
   * se hizo el cambio).
   */
  async isRevoked(userId: number, issuedAt: number | undefined, token: string) {
    const tokenHash = sessionHash(token);
    const { active, revoked, changedAt, keepHash } = await sessionState(userId, tokenHash);
    if (!active || revoked) return true;
    if (changedAt === null || issuedAt === undefined) return false;
    if (issuedAt >= Math.floor(changedAt)) return false;
    return keepHash !== tokenHash;
  },

  /** Cierra las demás sesiones; keepToken es la sesión que se conserva (null = ninguna). */
  async revokeOtherSessions(userId: number, keepToken: string | null) {
    await authRepository.revokeSessions(
      userId,
      keepToken ? sessionHash(keepToken) : null,
      Math.floor(Date.now() / 1000),
    );
    cache.clear();
  },

  /** Logout: la sesión deja de servir en el servidor, no solo en el dispositivo. */
  async revokeToken(userId: number, token: string, expiresAt: number | undefined) {
    const exp = expiresAt ?? Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
    await authRepository.revokeToken(userId, sessionHash(token), exp);
    cache.delete(`${userId}:${sessionHash(token)}`);
  },
};
