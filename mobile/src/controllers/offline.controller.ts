import { useSyncExternalStore } from 'react';
import { offlineStore } from '../services/offline/store';

/** Estado del modo sin conexión (modo actual, cambios pendientes y progreso de sincronización). */
export function useOffline() {
  return useSyncExternalStore(offlineStore.subscribe, offlineStore.get, offlineStore.get);
}

export {
  goOffline,
  synchronize,
  discardFailed,
  failedChanges,
  retryFailed,
} from '../services/offline/sync';

export function dismissSync() {
  offlineStore.setSync(null);
}
