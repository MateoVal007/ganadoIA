import type { Response } from 'express';

// Página a la que vuelve Stripe tras pagar desde el navegador del teléfono.
const returnPage = (paid: boolean) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GanadoIA</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;box-sizing:border-box;
font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#f4f7f5;color:#14211b}
main{max-width:420px;padding:28px;border:1px solid #dfe7e2;border-radius:16px;background:#fff;text-align:center;
box-shadow:0 10px 30px rgba(10,55,37,.08)}
h1{margin:0 0 8px;font-size:22px;color:${paid ? '#0d4430' : '#14211b'}}p{margin:0;color:#5b6b63;line-height:1.5}
</style></head><body><main>
<h1>${paid ? 'Pago recibido' : 'Pago cancelado'}</h1>
<p>${paid ? 'Tu suscripción se está reactivando. Vuelve a la app GanadoIA para continuar.' : 'No se realizó ningún cobro. Vuelve a la app GanadoIA para intentarlo de nuevo.'}</p>
</main></body></html>`;

export const billingReturnView = (response: Response, paid: boolean) =>
  response.type('html').send(returnPage(paid));
