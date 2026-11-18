import type { RequestHandler } from 'express';
import { bearerToken } from '../middleware/authenticate.js';
import { AppError } from '../middleware/error-handler.js';
import {
  changePasswordSchema,
  emailSchema,
  identityCodeSchema,
  onboardingSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyCodeSchema,
} from '../validators/auth.schemas.js';
import { authService } from '../services/auth.service.js';
import { sessionService } from '../services/session.service.js';
import { emptyView, jsonView } from '../views/json.view.js';

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const authController = {
  register: (async (request, response) =>
    jsonView(
      response,
      await authService.register(registerSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  verifyEmail: (async (request, response) => {
    const input = verifyCodeSchema.parse(request.body);
    jsonView(response, await authService.verifyEmail(input.email, input.code));
  }) satisfies RequestHandler,
  resendEmailVerification: (async (request, response) => {
    const input = emailSchema.parse(request.body);
    jsonView(response, await authService.resendEmailVerification(input.email));
  }) satisfies RequestHandler,
  login: (async (request, response) => {
    const input = loginSchema.parse(request.body);
    jsonView(response, await authService.login(input.email, input.password));
  }) satisfies RequestHandler,
  // El token deja de valer también en el servidor (no solo se borra del dispositivo).
  logout: (async (request, response) => {
    const token = bearerToken(request);
    if (token && request.auth?.sub)
      await sessionService.revokeToken(Number(request.auth.sub), token, request.auth.exp);
    emptyView(response);
  }) satisfies RequestHandler,
  requestPasswordReset: (async (request, response) => {
    const input = emailSchema.parse(request.body);
    jsonView(response, await authService.requestPasswordReset(input.email));
  }) satisfies RequestHandler,
  verifyPasswordReset: (async (request, response) => {
    const input = verifyCodeSchema.parse(request.body);
    jsonView(response, await authService.verifyPasswordReset(input.email, input.code));
  }) satisfies RequestHandler,
  resetPassword: (async (request, response) => {
    const input = resetPasswordSchema.parse(request.body);
    jsonView(response, await authService.resetPassword(input.resetToken, input.newPassword));
  }) satisfies RequestHandler,
  changePassword: (async (request, response) => {
    const input = changePasswordSchema.parse(request.body);
    jsonView(
      response,
      await authService.changePassword(
        userId(request),
        input.currentPassword,
        input.newPassword,
        bearerToken(request),
      ),
    );
  }) satisfies RequestHandler,
  requestIdentityVerification: (async (request, response) => {
    jsonView(response, await authService.requestIdentityVerification(userId(request)));
  }) satisfies RequestHandler,
  verifyIdentity: (async (request, response) => {
    const input = identityCodeSchema.parse(request.body);
    jsonView(response, await authService.verifyIdentity(userId(request), input.code));
  }) satisfies RequestHandler,
  completeOnboarding: (async (request, response) => {
    jsonView(
      response,
      await authService.completeOnboarding(userId(request), onboardingSchema.parse(request.body)),
    );
  }) satisfies RequestHandler,
};
