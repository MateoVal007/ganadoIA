import axios from 'axios';
import { persistentSession } from '../../models/session.model';

export const EXPIRED_PATH = '/suscripcion-vencida';
export const LOGIN_NOTICE_KEY = 'loginNotice';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  timeout: 10_000,
});

const pendingOperations = new Map<string, string>();
apiClient.interceptors.request.use((config) => {
  if (config.url?.startsWith('/owner/') && config.method !== 'get') {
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
