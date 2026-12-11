import crypto from 'node:crypto';
import { databasePool } from '../src/config/database.js';
import { authService } from '../src/services/auth.service.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('La prueba de integración no puede ejecutarse en producción.');
}

const email = `smoke.${crypto.randomUUID()}@ganadoia.test`;
// Contraseña temporal aleatoria: la cuenta de prueba se crea y se descarta en cada ejecución.
const smokePassword = `Ga${crypto.randomUUID()}`;

try {
  const registration = await authService.register({
    firstName: 'Prueba',
    lastName: 'Temporal',
    email,
    password: smokePassword,
  });
  if (!registration.debugCode) throw new Error('No se generó código de registro.');
  await authService.verifyEmail(email, registration.debugCode);

  const firstLogin = await authService.login(email, smokePassword);
  if (!firstLogin.accessToken) throw new Error('No se generó token de acceso.');

  const identity = await authService.requestIdentityVerification(firstLogin.user.id);
  if (!identity.debugCode) throw new Error('No se generó código de identidad.');
  await authService.verifyIdentity(firstLogin.user.id, identity.debugCode);

  const recovery = await authService.requestPasswordReset(email);
  if (!recovery.debugCode) throw new Error('No se generó código de recuperación.');
  const verifiedRecovery = await authService.verifyPasswordReset(email, recovery.debugCode);
  await authService.resetPassword(verifiedRecovery.resetToken, 'GanadoIA2027');

  const secondLogin = await authService.login(email, 'GanadoIA2027');
  await authService.changePassword(secondLogin.user.id, 'GanadoIA2027', 'GanadoIA2028');
  await authService.login(email, 'GanadoIA2028');

  console.log('Smoke test API/Aiven: 7 flujos correctos.');
} finally {
  await databasePool.execute('DELETE FROM users WHERE email = ?', [email]);
  await databasePool.end();
}
