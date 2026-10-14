// Petición directa al servidor, sin pasar por el modo sin conexión. La usan el cliente normal y la
// sincronización (que necesita llegar al servidor aunque la app esté en modo sin conexión).
export const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';

/** Código de error cuando el teléfono no logra comunicarse con el servidor. */
export const NETWORK_ERROR = 'NETWORK_ERROR';

export class ApiError extends Error {
  status: number;
  code?: string;
  issues?: Array<{ path: string; message: string }>;
  constructor(
    status: number,
    message: string,
    issues?: Array<{ path: string; message: string }>,
    code?: string,
  ) {
    super(message);
    this.status = status;
    this.issues = issues;
    this.code = code;
  }
}

export type SubscriptionLockCode = 'SUBSCRIPTION_EXPIRED' | 'SUBSCRIPTION_EXPIRED_MEMBER';
type LockListener = (code: SubscriptionLockCode, message: string) => void;
const lockListeners = new Set<LockListener>();

/** La sesión de autenticación escucha aquí cuando el backend informa una suscripción vencida. */
export function onSubscriptionLock(listener: LockListener) {
  lockListeners.add(listener);
  return () => {
    lockListeners.delete(listener);
  };
}

export type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
  operationKey?: string;
};

export async function serverRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.operationKey ? { 'Idempotency-Key': options.operationKey } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      'No hay conexión con el servidor. Revisa tu internet o activa el modo sin conexión.',
      undefined,
      NETWORK_ERROR,
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message ?? 'No fue posible conectar con el servidor.';
    if (
      options.token &&
      (data?.code === 'SUBSCRIPTION_EXPIRED' || data?.code === 'SUBSCRIPTION_EXPIRED_MEMBER')
    )
      lockListeners.forEach((listener) => listener(data.code, message));
    throw new ApiError(response.status, message, data?.issues, data?.code);
  }
  return data as T;
}
