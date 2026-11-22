import { ApiError, NETWORK_ERROR, serverRequest } from '../api/http';
import { offlineDb } from './database';
import { offlineStore, userIdFromToken } from './store';

const NO_INTERNET =
  'No hay conexión a internet. Tus cambios siguen guardados en el teléfono; intenta de nuevo cuando tengas señal.';

async function checkServer() {
  await serverRequest('/health', { timeoutMs: 8000 });
}

/** Descarga y guarda en el teléfono los datos de cada rancho (y la vista por defecto). */
async function downloadRanches(
  token: string,
  userId: number,
  ranchIds: number[],
  onStep: (label: string) => void,
) {
  const keys = ['/owner/data', ...ranchIds.map((id) => `/owner/data?ranchId=${id}`)];
  for (const key of keys) {
    onStep(key === '/owner/data' ? 'Datos generales' : 'Datos del rancho');
    try {
      await offlineDb.writeCache(userId, key, await serverRequest(key, { token, timeoutMs: 30000 }));
    } catch (error) {
      if (error instanceof ApiError && [401, 402, 403].includes(error.status))
        await offlineDb.clearCache(userId);
      throw error;
    }
  }
}

/**
 * Pasa al modo sin conexión. Antes, si hay internet, guarda una copia actualizada de todos los
 * ranchos para trabajar con ella; si no hay, sigue con la última copia que tenga el teléfono.
 */
export async function goOffline(token: string, ranchIds: number[]) {
  const userId = userIdFromToken(token);
  if (!userId) return { ok: false, message: 'Inicia sesión nuevamente.' };
  const total = ranchIds.length + 1;
  let done = 0;
  offlineStore.setSync({
    phase: 'checking',
    done,
    total,
    label: 'Preparando el modo sin conexión',
  });
  try {
    await checkServer();
    await downloadRanches(token, userId, ranchIds, (label) => {
      offlineStore.setSync({ phase: 'refresh', done: done++, total, label });
    });
    await offlineStore.markSynced();
  } catch (error) {
    const hasCopy = await offlineDb.readCache(userId, '/owner/data');
    if (!hasCopy || !(error instanceof ApiError && error.code === NETWORK_ERROR)) {
      offlineStore.setSync({
        phase: 'error',
        done,
        total,
        message:
          error instanceof ApiError && error.code === NETWORK_ERROR
            ? 'No hay internet y el teléfono todavía no tiene datos guardados. Conéctate una vez para descargarlos.'
            : error instanceof Error
              ? error.message
              : 'No se pudieron guardar los datos en el teléfono.',
      });
      return { ok: false };
    }
  }
  await offlineStore.setMode('offline');
  offlineStore.setSync({
    phase: 'done',
    done: total,
    total,
    message: 'Modo sin conexión activado. Lo que registres se guardará en el teléfono.',
  });
  return { ok: true };
}

/**
 * Vuelve al modo en línea: sube los cambios en el mismo orden en que se hicieron, luego recupera
 * todo desde el servidor y recién entonces cambia de modo. Si se corta la red a mitad de camino,
 * lo que falta queda guardado y la app sigue sin conexión.
 */
const activeSyncs = new Map<number, Promise<{ ok: boolean; failed?: number }>>();
export function synchronize(token: string, ranchIds: number[]) {
  const userId = userIdFromToken(token);
  if (!userId) return Promise.resolve({ ok: false });
  const active = activeSyncs.get(userId);
  if (active) return active;
  const run = synchronizeChanges(token, ranchIds).finally(() => activeSyncs.delete(userId));
  activeSyncs.set(userId, run);
  return run;
}

async function synchronizeChanges(token: string, ranchIds: number[]) {
  const userId = userIdFromToken(token);
  if (!userId) return { ok: false };
  const items = await offlineDb.outbox(userId, 'PENDING');
  const total = items.length + 1;
  offlineStore.setSync({ phase: 'checking', done: 0, total, label: 'Comprobando la conexión' });
  try {
    await checkServer();
  } catch {
    offlineStore.setSync({ phase: 'error', done: 0, total, message: NO_INTERNET });
    return { ok: false };
  }

  let failed = 0;
  for (const [index, item] of items.entries()) {
    offlineStore.setSync({ phase: 'upload', done: index, total, label: item.label });
    try {
      await serverRequest(item.path, {
        method: item.method,
        body: item.body,
        token,
        timeoutMs: 30000,
        operationKey: item.operationKey,
      });
      // Solo se borra del teléfono después de que el servidor confirmó el cambio.
      await offlineDb.remove(item.id);
    } catch (error) {
      if (error instanceof ApiError && error.code === NETWORK_ERROR) {
        await offlineStore.refreshCounts();
        offlineStore.setSync({ phase: 'error', done: index, total, message: NO_INTERNET });
        return { ok: false };
      }
      // El servidor rechazó el cambio (por ejemplo, un límite del plan): queda para revisarlo.
      failed += 1;
      await offlineDb.markFailed(
        item.id,
        error instanceof Error ? error.message : 'El servidor rechazó este cambio.',
      );
    }
  }

  offlineStore.setSync({
    phase: 'refresh',
    done: items.length,
    total,
    label: 'Recuperando datos del servidor',
  });
  try {
    await downloadRanches(token, userId, ranchIds, () => undefined);
  } catch {
    await offlineStore.refreshCounts();
    offlineStore.setSync({
      phase: 'error',
      done: items.length,
      total,
      message:
        'Los cambios enviados se guardaron, pero no se pudo actualizar la copia del teléfono. Reintenta sincronizar; no se volverán a registrar.',
    });
    return { ok: false, failed };
  }
  await offlineStore.setMode('online');
  await offlineStore.markSynced();
  await offlineStore.refreshCounts();
  offlineStore.setSync({
    phase: 'done',
    done: total,
    total,
    message: failed
      ? `Se subieron ${items.length - failed} de ${items.length} cambios. ${failed} no se pudo${failed === 1 ? '' : 'ieron'} guardar: revísalo${failed === 1 ? '' : 's'} abajo.`
      : items.length
        ? `Listo: se subieron ${items.length} cambio${items.length === 1 ? '' : 's'} y los datos están actualizados.`
        : 'Listo: los datos están actualizados desde el servidor.',
  });
  return { ok: true, failed };
}

export async function discardFailed(token: string) {
  const userId = userIdFromToken(token);
  if (userId) await offlineDb.discardFailed(userId);
  await offlineStore.refreshCounts();
  offlineStore.bump();
}

export async function retryFailed(token: string, ranchIds: number[]) {
  const userId = userIdFromToken(token);
  if (userId) await offlineDb.retryFailed(userId);
  await offlineStore.refreshCounts();
  return synchronize(token, ranchIds);
}

export async function failedChanges(token: string) {
  const userId = userIdFromToken(token);
  return userId ? offlineDb.outbox(userId, 'FAILED') : [];
}
