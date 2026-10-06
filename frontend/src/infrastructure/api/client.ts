import axios from 'axios';
import { persistentSession } from '../../models/session.model';

export const EXPIRED_PATH = '/suscripcion-vencida';
export const LOGIN_NOTICE_KEY = 'loginNotice';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  timeout: 10_000,
});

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
