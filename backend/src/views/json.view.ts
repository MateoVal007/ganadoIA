import type { Response } from 'express';

export const jsonView = (response: Response, data: unknown, statusCode = 200) =>
  response.status(statusCode).json(data);

export const emptyView = (response: Response, statusCode = 204) =>
  response.status(statusCode).send();
