import type { ErrorRequestHandler, RequestHandler } from 'express';
import { friendlyIssue } from '../validators/field-error.js';
import { ZodError } from 'zod';

import { AppError } from '../errors/app-error.js';

export const notFoundHandler: RequestHandler = (_request, response) => {
  response.status(404).json({ message: 'Recurso no encontrado.' });
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  void _next;
  if (error instanceof AppError) {
    response
      .status(error.statusCode)
      .json(error.code ? { message: error.message, code: error.code } : { message: error.message });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      message: 'Los datos enviados no son válidos.',
      issues: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: friendlyIssue(issue),
      })),
    });
    return;
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ER_DUP_ENTRY'
  ) {
    const detail = 'sqlMessage' in error ? String(error.sqlMessage) : '';
    const message = /email/i.test(detail)
      ? 'Ya existe una cuenta con ese correo.'
      : /ear_tag|caravana/i.test(detail)
        ? 'La caravana ya está registrada.'
        : /code|codigo/i.test(detail)
          ? 'El código ya está registrado.'
          : 'Ya existe un registro con esos datos. Revisa el código, nombre o identificador.';
    response.status(409).json({ message });
    return;
  }

  if (error?.type === 'entity.too.large') {
    response.status(413).json({ message: 'El archivo o la solicitud supera el tamaño permitido.' });
    return;
  }
  if (error?.type === 'entity.parse.failed') {
    response.status(400).json({ message: 'El contenido JSON no es válido.' });
    return;
  }
  if (error?.type === 'encoding.unsupported' || error?.type === 'charset.unsupported') {
    response.status(415).json({ message: 'La codificación del contenido no es compatible.' });
    return;
  }
  // Algunos errores del controlador MySQL incluyen la consulta completa y sus valores.
  console.error('Error de la API', error?.name, error?.code);
  response.status(500).json({ message: 'Error interno del servidor.' });
};
