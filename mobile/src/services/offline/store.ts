import { offlineDb } from './database';

export type ConnectionMode = 'online' | 'offline';

export type SyncProgress = {
  phase: 'checking' | 'upload' | 'refresh' | 'done' | 'error';
  done: number;
  total: number;
  label?: string;
  message?: string;
};

export type OfflineState = {
  userId: number | null;
  mode: ConnectionMode;
  pending: number;
  failed: number;
  /** Fecha de la última copia de datos recibida del servidor. */
  lastSyncAt: number | null;
  sync: SyncProgress | null;
  /** Aumenta cada vez que cambian los datos locales, para que las pantallas recarguen. */
  version: number;
};

let state: OfflineState = {
  userId: null,
  mode: 'online',
  pending: 0,
  failed: 0,
  lastSyncAt: null,
  sync: null,
  version: 0,
};
const listeners = new Set<(state: OfflineState) => void>();

function set(patch: Partial<OfflineState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener(state));
}

/** El usuario se toma del token (JWT) para separar los datos locales de cada cuenta. */
export function userIdFromToken(token: string | null | undefined) {
  if (!token) return null;
  try {
    const payload = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const { sub, exp } = JSON.parse(atob(payload));
    const id = Number(sub);
    return typeof exp === 'number' && exp * 1000 > Date.now() && Number.isSafeInteger(id) && id > 0
      ? id
      : null;
  } catch {
    return null;
  }
}

export const offlineStore = {
  get: () => state,
  subscribe(listener: (state: OfflineState) => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  async load(userId: number | null) {
    if (!userId) {
      set({ userId: null, mode: 'online', pending: 0, failed: 0, lastSyncAt: null, sync: null });
      return;
    }
    const [mode, lastSync] = await Promise.all([
      offlineDb.getSetting(`mode:${userId}`),
      offlineDb.getSetting(`lastSync:${userId}`),
    ]);
    set({
      userId,
      mode: mode === 'offline' ? 'offline' : 'online',
      lastSyncAt: lastSync ? Number(lastSync) : null,
    });
    await this.refreshCounts();
  },
  async setMode(mode: ConnectionMode) {
    if (state.userId) await offlineDb.setSetting(`mode:${state.userId}`, mode);
    set({ mode, version: state.version + 1 });
  },
  async markSynced() {
    const now = Date.now();
    if (state.userId) await offlineDb.setSetting(`lastSync:${state.userId}`, String(now));
    set({ lastSyncAt: now });
  },
  async refreshCounts() {
    if (!state.userId) return;
    const items = await offlineDb.outbox(state.userId);
    set({
      pending: items.filter((item) => item.status === 'PENDING').length,
      failed: items.filter((item) => item.status === 'FAILED').length,
    });
  },
  /** Avisa a las pantallas que los datos locales cambiaron (nuevo cambio guardado, sincronización). */
  bump() {
    set({ version: state.version + 1 });
  },
  setSync(sync: SyncProgress | null) {
    set({ sync });
  },
};
