import axios from 'axios';

export function getFormError(error: unknown) {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data.message ?? 'No fue posible conectar con el servidor.';
  }
  return 'Ocurrió un error inesperado.';
}
