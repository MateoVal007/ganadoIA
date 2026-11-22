import { Router } from 'express';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate, authenticateFirstAccess } from '../middleware/authenticate.js';
import { byIpAndEmail, byUser, rateLimit } from '../middleware/rate-limit.js';
import { authController } from '../controllers/auth.controller.js';

const FIFTEEN_MINUTES = 15 * 60_000;

// Contraseñas y códigos de 6 dígitos: frena la fuerza bruta contra una misma cuenta.
const credentialLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 10,
  key: byIpAndEmail,
  message: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.',
});
// Endpoints que envían correos: evita el spam y el abuso del proveedor de correo.
const mailLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 5,
  key: byIpAndEmail,
  message: 'Ya enviamos varios correos. Espera 15 minutos antes de pedir otro.',
});
const mailPerIpLimit = rateLimit({
  windowMs: 60 * 60_000,
  max: 30,
  message: 'Demasiadas solicitudes desde esta red. Inténtalo más tarde.',
});
const sessionCredentialLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 10,
  key: byUser,
  message: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.',
});

export const authRouter = Router();

authRouter.post('/register', mailPerIpLimit, mailLimit, asyncHandler(authController.register));
authRouter.post('/verify-email', credentialLimit, asyncHandler(authController.verifyEmail));
authRouter.post(
  '/verify-email/resend',
  mailPerIpLimit,
  mailLimit,
  asyncHandler(authController.resendEmailVerification),
);
authRouter.post('/login', credentialLimit, asyncHandler(authController.login));
authRouter.post('/logout', authenticateFirstAccess, asyncHandler(authController.logout));
authRouter.post(
  '/password/forgot',
  mailPerIpLimit,
  mailLimit,
  asyncHandler(authController.requestPasswordReset),
);
authRouter.post(
  '/password/verify',
  credentialLimit,
  asyncHandler(authController.verifyPasswordReset),
);
authRouter.post('/password/reset', credentialLimit, asyncHandler(authController.resetPassword));
authRouter.post(
  '/password/change',
  authenticateFirstAccess,
  sessionCredentialLimit,
  asyncHandler(authController.changePassword),
);
authRouter.post(
  '/identity/request',
  authenticate,
  mailLimit,
  asyncHandler(authController.requestIdentityVerification),
);
authRouter.post(
  '/identity/verify',
  authenticate,
  sessionCredentialLimit,
  asyncHandler(authController.verifyIdentity),
);
authRouter.post(
  '/onboarding/complete',
  authenticate,
  asyncHandler(authController.completeOnboarding),
);
