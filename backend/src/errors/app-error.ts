export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    // Código estable para que los clientes reaccionen sin depender del texto del mensaje.
    public readonly code?: string,
  ) {
    super(message);
  }
}
