import { FormValidationError } from '../../models/form-validation-error.model';
import { SERVER_SLOW_EVENT } from '../../models/server-status.model';
import axios from 'axios';
import { persistentSession } from '../../models/session.model';

export const EXPIRED_PATH = '/suscripcion-vencida';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  // El plan gratis de Render apaga la API tras un rato sin uso y tarda hasta ~50 s en volver:
  // se espera lo suficiente para que despierte en vez de mostrar "No fue posible conectar".
  timeout: 60_000,
});

/** Aviso global "el servidor se está iniciando": lo muestra la vista ServerWakeNotice. */
const SLOW_AFTER_MS = 6_000;
let slowRequests = 0;
const slowTimers = new WeakMap<object, { timer: number; slow: boolean }>();
const setSlow = (delta: number) => {
  slowRequests = Math.max(0, slowRequests + delta);
  window.dispatchEvent(new CustomEvent<boolean>(SERVER_SLOW_EVENT, { detail: slowRequests > 0 }));
};
function startTracking(config: object) {
  const entry = { timer: 0, slow: false };
  entry.timer = window.setTimeout(() => {
    entry.slow = true;
    setSlow(1);
  }, SLOW_AFTER_MS);
  slowTimers.set(config, entry);
}
function stopTracking(config: object | undefined) {
  const entry = config ? slowTimers.get(config) : undefined;
  if (!entry) return;
  window.clearTimeout(entry.timer);
  if (entry.slow) setSlow(-1);
  slowTimers.delete(config!);
}

/**
 * Despierta la API en segundo plano al abrir la web: así, cuando el usuario envía un formulario,
 * ya está lista. No muestra nada ni afecta si falla.
 */
export function wakeApi() {
  void fetch(`${apiClient.defaults.baseURL}/health`, { cache: 'no-store' }).catch(() => undefined);
}

apiClient.interceptors.request.use((config) => {
  startTracking(config);
  return config;
});
apiClient.interceptors.response.use(
  (response) => {
    stopTracking(response.config);
    return response;
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config) return Promise.reject(error);
    const config = error.config as typeof error.config & { retriedAfterWake?: boolean };
    stopTracking(config);
    // Sin respuesta (API despertando o red lenta): las lecturas se reintentan una vez.
    // Las acciones que guardan o envían algo no se repiten, para no duplicarlas.
    if (!error.response && config.method === 'get' && !config.retriedAfterWake) {
      config.retriedAfterWake = true;
      return apiClient(config);
    }
    return Promise.reject(error);
  },
);

const pendingOperations = new Map<string, string>();
apiClient.interceptors.request.use(async (config) => {
  if (config.url?.startsWith('/owner/') && config.method !== 'get') {
    const { recordIssues } = await import('../../../../backend/src/validators/owner-write');
    const issues = recordIssues(config.method?.toUpperCase() ?? '', config.url, config.data);
    if (issues.length) throw new FormValidationError(issues);
    const fingerprint = `${config.method}:${config.url}:${typeof config.data === 'string' ? config.data : JSON.stringify(config.data)}`;
    let key = pendingOperations.get(fingerprint);
    if (!key) {
      key = crypto.randomUUID();
      pendingOperations.set(fingerprint, key);
    }
    config.headers.set('Idempotency-Key', key);
  }
  return config;
});
function forgetOperation(key: unknown) {
  for (const [fingerprint, saved] of pendingOperations)
    if (saved === key) pendingOperations.delete(fingerprint);
}
apiClient.interceptors.response.use(
  (response) => {
    forgetOperation(response.config.headers.get('Idempotency-Key'));
    return response;
  },
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response && error.response.status < 500)
      forgetOperation(error.config?.headers.get('Idempotency-Key'));
    return Promise.reject(error);
  },
);

// Si la suscripción vence, se conserva la sesión y se limita el acceso hasta su renovación.
apiClient.interceptors.response.use(undefined, (error: unknown) => {
  const data = axios.isAxiosError(error)
    ? (error.response?.data as { code?: string; message?: string } | undefined)
    : undefined;
  if (data?.code === 'SESSION_INVALID' && persistentSession.token()) {
    const sent = axios.isAxiosError(error) ? error.config?.headers.get('Authorization') : undefined;
    // Una respuesta atrasada de la sesión anterior no cierra un login nuevo.
    if (sent === `Bearer ${persistentSession.token()}`) {
      persistentSession.clear();
      sessionStorage.setItem(
        'loginNotice',
        'Tu sesión venció o ya no es válida. Inicia sesión nuevamente.',
      );
      if (window.location.pathname !== '/login') window.location.replace('/login');
    }
  }
  if (data?.code === 'SUBSCRIPTION_EXPIRED') {
    const user = persistentSession.user();
    if (user) persistentSession.saveUser({ ...user, subscriptionLocked: true });
    if (window.location.pathname !== EXPIRED_PATH) window.location.replace(EXPIRED_PATH);
  }
  if (data?.code === 'SUBSCRIPTION_EXPIRED_MEMBER' && persistentSession.token()) {
    const user = persistentSession.user();
    if (user) persistentSession.saveUser({ ...user, subscriptionLocked: true });
    if (window.location.pathname !== EXPIRED_PATH) window.location.replace(EXPIRED_PATH);
  }
  return Promise.reject(error);
});
