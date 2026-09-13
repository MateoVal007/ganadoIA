import { createApp } from './app.js';
import { env } from './config/env.js';
import { authRepository } from './models/auth.model.js';
import { notificationService } from './services/notification.service.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`GanadoIA API listening on http://localhost:${env.PORT}`);
});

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
