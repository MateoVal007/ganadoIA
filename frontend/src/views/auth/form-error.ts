import axios from 'axios';

interface ApiErrorResponse {
  message?: string;
  issues?: Array<{ path: string; message: string }>;
}

export function getFormError(error: unknown) {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const issues = error.response?.data.issues;
    if (issues?.length) {
      return [...new Set(issues.map((issue) => issue.message))].join(' ');
    }
    return error.response?.data.message ?? 'No fue posible conectar con el servidor.';
  }
  return 'Ocurrió un error inesperado.';
}
