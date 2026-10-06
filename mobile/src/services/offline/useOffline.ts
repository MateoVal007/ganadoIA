import { useSyncExternalStore } from 'react';
import { offlineStore } from './store';

/** Estado del modo sin conexión (modo actual, cambios pendientes y progreso de sincronización). */
export function useOffline() {
  return useSyncExternalStore(offlineStore.subscribe, offlineStore.get, offlineStore.get);
}
