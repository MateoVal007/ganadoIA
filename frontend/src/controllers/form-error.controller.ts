import { FormValidationError } from '../models/form-validation-error.model';
import axios from 'axios';

interface ApiErrorResponse {
  message?: string;
  code?: string;
  issues?: Array<{ path: string; message: string }>;
}

export function getFormError(error: unknown) {
  if (error instanceof FormValidationError) return error.message;
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const issues = error.response?.data.issues;
    if (issues?.length) {
      return [...new Set(issues.map((issue) => issue.message))].join(' ');
    }
    return error.response?.data.message ?? 'No fue posible conectar con el servidor.';
  }
  return 'Ocurrió un error inesperado.';
}

export function getFormFieldErrors(error: unknown) {
  if (error instanceof FormValidationError)
    return Object.fromEntries(error.issues.map((issue) => [issue.path, issue.message]));
  if (!axios.isAxiosError<ApiErrorResponse>(error)) return {};
  const data = error.response?.data;
  if (data?.code === 'RANCH_NAME_TAKEN') return { name: data.message ?? '' };
  const errors: Record<string, string> = {};
  for (const issue of data?.issues ?? []) errors[issue.path] ??= issue.message;
  return errors;
}
