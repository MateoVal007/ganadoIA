import { readFile } from 'node:fs/promises';
import { createApp } from './app.js';
import { rawDatabasePool } from './config/database.js';
import { env } from './config/env.js';
import { authRepository } from './models/auth.model.js';
import { notificationService } from './services/notification.service.js';
import { feedingConsumptionService } from './services/feeding-consumption.service.js';
import { subscriptionPurge } from './services/subscription-purge.service.js';
import { billingService } from './services/billing.service.js';
import { ensureOperationStorage } from './services/idempotency.service.js';

const app = createApp();

await ensureOperationStorage();
await rawDatabasePool.query(
  await readFile(new URL('../../database/migrations/032_ranch_animal_sequences.sql', import.meta.url), 'utf8'),
);

const server = app.listen(env.PORT, () => {
  console.log(`GanadoIA API listening on http://localhost:${env.PORT}`);
});
// El balanceador de Render reutiliza conexiones: el keep-alive del servidor debe durar más que el
// suyo para no cortar peticiones en vuelo. requestTimeout evita clientes lentos que acaparan sockets.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 60_000;

// Cierre ordenado: en cada despliegue Render envía SIGTERM. Se dejan de aceptar conexiones, se
// terminan las peticiones en curso y se cierra el pool de MySQL.
let shuttingDown = false;
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} recibido: cerrando la API…`);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(() => {
    rawDatabasePool
      .end()
      .catch((error) => console.error('No se pudo cerrar el pool de MySQL:', error))
      .finally(() => process.exit(0));
  });
  server.closeIdleConnections();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

const cleanStaleAccounts = () =>
  authRepository
    .cleanupStaleUnverifiedUsers()
    .catch((error) => console.error('No se pudieron limpiar las cuentas sin verificar:', error));
void cleanStaleAccounts();
setInterval(cleanStaleAccounts, 6 * 60 * 60 * 1000).unref();

const createSubscriptionReminders = () =>
  notificationService
    .createDailySubscriptionReminders()
    .catch((error) => console.error('No se pudieron crear recordatorios de suscripción:', error));
void createSubscriptionReminders();
setInterval(createSubscriptionReminders, 24 * 60 * 60 * 1000).unref();

// El consumo diario de los planes de alimentación también se regulariza aunque nadie abra el panel.
const processFeedingConsumption = () =>
  feedingConsumptionService
    .processDue()
    .catch((error) => console.error('No se pudo registrar el consumo de alimentación:', error));
void processFeedingConsumption();
setInterval(processFeedingConsumption, 60 * 60 * 1000).unref();

// Organizaciones sin pago: inicia el plazo de 30 días y elimina los datos de las que lo superaron.
const purgeUnpaidOrganizations = () =>
  subscriptionPurge
    .purgeExpired()
    .catch((error) => console.error('No se pudo revisar las organizaciones sin pago:', error));
void purgeUnpaidOrganizations();
setInterval(purgeUnpaidOrganizations, 60 * 60 * 1000).unref();

// Los planes del panel (también los que existían antes de conectar Stripe) se reflejan en su catálogo.
void billingService
  .syncAllPlans()
  .catch((error) =>
    console.error('No se pudo sincronizar el catálogo de planes con Stripe:', error),
  );
