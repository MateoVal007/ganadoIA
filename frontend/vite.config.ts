import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * Política de seguridad de contenido (CSP) para la web compilada: solo se ejecutan scripts
 * propios y de Stripe, y solo se conecta con la API y Stripe. Aunque alguien lograra inyectar
 * HTML, el navegador no ejecutaría scripts ajenos (protección contra XSS).
 * Se agrega solo al compilar: en desarrollo Vite necesita scripts y websockets propios.
 */
const contentSecurityPolicy = (apiUrl: string): Plugin => {
  const apiOrigin = new URL(apiUrl).origin;
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://js.stripe.com https://*.js.stripe.com",
    // React usa atributos style en línea; no permite scripts.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.stripe.com",
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigin} https://api.stripe.com https://*.stripe.com`,
    'frame-src https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com',
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'ganadoia-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiUrl = env.VITE_API_URL || process.env.VITE_API_URL || 'http://localhost:3000/api';
  return {
    plugins: [react(), contentSecurityPolicy(apiUrl)],
  };
});
