const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';

export class ApiError extends Error {
  status: number;
  issues?: Array<{ path: string; message: string }>;
  constructor(status: number, message: string, issues?: Array<{ path: string; message: string }>) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

type RequestOptions = { method?: string; body?: unknown; token?: string | null };

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message ?? 'No fue posible conectar con el servidor.',
      data?.issues,
    );
  }
  return data as T;
}

export function getFormError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.issues?.length) return [...new Set(error.issues.map((i) => i.message))].join(' ');
    return error.message;
  }
  return 'Ocurrió un error inesperado.';
}