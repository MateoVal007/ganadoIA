import { Router } from 'express';
import { asyncHandler } from '../middleware/async-handler.js';
import { authenticate } from '../middleware/authenticate.js';
import { authController } from '../controllers/auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', asyncHandler(authController.register));
authRouter.post('/verify-email', asyncHandler(authController.verifyEmail));
authRouter.post('/verify-email/resend', asyncHandler(authController.resendEmailVerification));
authRouter.post('/login', asyncHandler(authController.login));
authRouter.post('/logout', authenticate, authController.logout);
authRouter.post('/password/forgot', asyncHandler(authController.requestPasswordReset));
authRouter.post('/password/verify', asyncHandler(authController.verifyPasswordReset));
authRouter.post('/password/reset', asyncHandler(authController.resetPassword));
authRouter.post('/password/change', authenticate, asyncHandler(authController.changePassword));
authRouter.post(
  '/identity/request',
  authenticate,
  asyncHandler(authController.requestIdentityVerification),
);
authRouter.post('/identity/verify', authenticate, asyncHandler(authController.verifyIdentity));
authRouter.post(
  '/onboarding/complete',
  authenticate,
  asyncHandler(authController.completeOnboarding),
);
