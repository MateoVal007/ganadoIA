import type { RequestHandler } from 'express';
import { gzip } from 'node:zlib';

const MIN_BYTES = 1024;

/**
 * Comprime con gzip las respuestas JSON grandes (como el panel del propietario) cuando el cliente
 * lo acepta. Usa zlib de Node, sin dependencias. Navegadores y la app Android descomprimen solos.
 */
export const compressJson: RequestHandler = (request, response, next) => {
  if (!/\bgzip\b/.test(request.headers['accept-encoding'] ?? '')) {
    next();
    return;
  }
  const sendJson = response.json.bind(response);
  response.json = (body: unknown) => {
    const text = JSON.stringify(body);
    if (text === undefined || Buffer.byteLength(text) < MIN_BYTES) return sendJson(body);
    gzip(text, { level: 6 }, (error, compressed) => {
      if (response.headersSent) return;
      if (error) {
        sendJson(body);
        return;
      }
      response.vary('Accept-Encoding');
      response.setHeader('Content-Encoding', 'gzip');
      response.type('application/json');
      response.send(compressed);
    });
    return response;
  };
  next();
};
