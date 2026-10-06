import axios from 'axios';
import { persistentSession } from '../../models/session.model';

export const EXPIRED_PATH = '/suscripcion-vencida';
export const LOGIN_NOTICE_KEY = 'loginNotice';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  timeout: 10_000,
});

// Si la suscripción vence con la sesión abierta, el backend responde con un código estable:
// el propietario pasa a la pantalla de pago y el colaborador vuelve al login con el aviso.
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
    persistentSession.clear();
    sessionStorage.setItem(LOGIN_NOTICE_KEY, data.message ?? '');
    window.location.replace('/login');
  }
  return Promise.reject(error);
});
