import type { RequestHandler } from 'express';
import { jsonView } from '../views/json.view.js';

export const healthController = {
  status: ((_request, response) => {
    jsonView(response, { status: 'ok', service: 'GanadoIA API' });
  }) satisfies RequestHandler,
};
