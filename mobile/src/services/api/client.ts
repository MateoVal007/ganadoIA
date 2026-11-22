import { recordIssues } from '../../../../backend/src/validators/owner-write';
import { ApiError, NETWORK_ERROR, serverRequest, type RequestOptions } from './http';
import { offlineDb } from '../offline/database';
import { applyPendingChanges, localId } from '../offline/overlay';
import { queueLabel, referencesLocalRecord } from '../offline/rules';
import { offlineStore, userIdFromToken } from '../offline/store';

export { ApiError, NETWORK_ERROR, onSubscriptionLock, type SubscriptionLockCode } from './http';
const pendingOperationKeys = new Map<string, Promise<string>>();

// Los datos del rancho se muestran con los cambios hechos sin conexión que aún no se subieron.
async function withPendingChanges<T>(path: string, data: T, userId: number): Promise<T> {
  if (!path.startsWith('/owner/data')) return data;
  const pending = await offlineDb.outbox(userId, 'PENDING');
  return pending.length ? applyPendingChanges(data, pending, userId) : data;
}

/**
 * Todas las pantallas pasan por aquí:
 * - En línea: consulta el servidor y guarda una copia de cada lectura en el teléfono (SQLite).
 *   Si se corta la red, muestra la última copia guardada.
 * - Sin conexión: las lecturas salen de la copia local y los cambios de trabajo de campo se
 *   guardan en una cola para subirlos al volver al modo en línea.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const userId = userIdFromToken(options.token);
  if (options.token && userId === null)
    throw new ApiError(401, 'Tu sesión ha expirado. Inicia sesión nuevamente.');
  const state = offlineStore.get();
  const offline = userId !== null && state.userId === userId && state.mode === 'offline';

  if (method === 'GET') {
    if (!offline) {
      try {
        const data = await serverRequest<T>(path, options);
        if (userId) void offlineDb.writeCache(userId, path, data).catch(() => undefined);
        return userId ? withPendingChanges(path, data, userId) : data;
      } catch (error) {
        if (error instanceof ApiError && userId && [401, 402, 403].includes(error.status))
          await offlineDb.clearCache(userId);
        if (error instanceof ApiError && error.code === NETWORK_ERROR && userId) {
          const cached = await offlineDb.readCache<T>(userId, path);
          if (cached) return withPendingChanges(path, cached.data, userId);
        }
        throw error;
      }
    }
    const cached = await offlineDb.readCache<T>(userId, path);
    if (!cached)
      throw new ApiError(
        0,
        'Esta información no se descargó antes de pasar al modo sin conexión. Vuelve al modo en línea para verla.',
        undefined,
        'OFFLINE_NO_DATA',
      );
    return withPendingChanges(path, cached.data, userId);
  }

  const issues = recordIssues(method, path, options.body);
  if (issues.length) throw new ApiError(400, 'Revisa los datos del formulario.', issues);
  const fingerprint = `${userId}:${method}:${path}:${JSON.stringify(options.body)}`;
  if (
    !options.operationKey &&
    userId &&
    path.startsWith('/owner/') &&
    !pendingOperationKeys.has(fingerprint)
  )
    pendingOperationKeys.set(fingerprint, offlineDb.newOperationKey());
  const operationKey = options.operationKey ?? (await pendingOperationKeys.get(fingerprint));
  if (!offline) {
    try {
      const result = await serverRequest<T>(path, { ...options, operationKey });
      pendingOperationKeys.delete(fingerprint);
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.status > 0 && error.status < 500)
        pendingOperationKeys.delete(fingerprint);
      if (
        !(error instanceof ApiError) ||
        error.code !== NETWORK_ERROR ||
        !userId ||
        !queueLabel(method, path, options.body)
      )
        throw error;
      await offlineStore.setMode('offline');
    }
  }

  const label = queueLabel(method, path, options.body);
  if (!label)
    throw new ApiError(
      0,
      'Esta acción necesita conexión a internet. Vuelve al modo en línea para realizarla.',
      undefined,
      'OFFLINE_UNSUPPORTED',
    );
  if (referencesLocalRecord(path, options.body))
    throw new ApiError(
      409,
      'Este registro se creó sin conexión y todavía no está en el servidor. Vuelve al modo en línea para sincronizar y poder usarlo.',
      undefined,
      'OFFLINE_LOCAL_RECORD',
    );
  if (!userId) throw new ApiError(401, 'Debes iniciar sesión.');
  const outboxId = await offlineDb.enqueue({
    userId,
    method,
    path,
    body: options.body,
    label,
    operationKey,
  });
  pendingOperationKeys.delete(fingerprint);
  await offlineStore.refreshCounts();
  const temporaryId = localId(outboxId);
  const body = (options.body ?? {}) as { animals?: unknown[] };
  return {
    message: 'Guardado en el teléfono. Se subirá al servidor cuando vuelvas al modo en línea.',
    id: temporaryId,
    ids: [temporaryId],
    created: Array.isArray(body.animals) ? body.animals.length : 1,
    offline: true,
  } as T;
}
