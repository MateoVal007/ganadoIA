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

export function getFormError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.issues?.length) return [...new Set(error.issues.map((i) => i.message))].join(' ');
    return error.message;
  }
  return 'Ocurrió un error inesperado.';
}
