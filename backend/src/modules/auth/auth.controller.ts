import type { RequestHandler } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import {
  changePasswordSchema,
  emailSchema,
  identityCodeSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyCodeSchema,
} from './auth.schemas.js';
import { authService } from './auth.service.js';

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const authController = {
  register: (async (request, response) =>
    response
      .status(201)
      .json(
        await authService.register(registerSchema.parse(request.body)),
      )) satisfies RequestHandler,
  verifyEmail: (async (request, response) => {
    const input = verifyCodeSchema.parse(request.body);
    response.json(await authService.verifyEmail(input.email, input.code));
  }) satisfies RequestHandler,
  resendEmailVerification: (async (request, response) => {
    const input = emailSchema.parse(request.body);
    response.json(await authService.resendEmailVerification(input.email));
  }) satisfies RequestHandler,
  login: (async (request, response) => {
    const input = loginSchema.parse(request.body);
    response.json(await authService.login(input.email, input.password));
  }) satisfies RequestHandler,
  logout: ((_request, response) => response.status(204).send()) satisfies RequestHandler,
  requestPasswordReset: (async (request, response) => {
    const input = emailSchema.parse(request.body);
    response.json(await authService.requestPasswordReset(input.email));
  }) satisfies RequestHandler,
  verifyPasswordReset: (async (request, response) => {
    const input = verifyCodeSchema.parse(request.body);
    response.json(await authService.verifyPasswordReset(input.email, input.code));
  }) satisfies RequestHandler,
  resetPassword: (async (request, response) => {
    const input = resetPasswordSchema.parse(request.body);
    response.json(await authService.resetPassword(input.resetToken, input.newPassword));
  }) satisfies RequestHandler,
  changePassword: (async (request, response) => {
    const input = changePasswordSchema.parse(request.body);
    response.json(
      await authService.changePassword(userId(request), input.currentPassword, input.newPassword),
    );
  }) satisfies RequestHandler,
  requestIdentityVerification: (async (request, response) => {
    response.json(await authService.requestIdentityVerification(userId(request)));
  }) satisfies RequestHandler,
  verifyIdentity: (async (request, response) => {
    const input = identityCodeSchema.parse(request.body);
    response.json(await authService.verifyIdentity(userId(request), input.code));
  }) satisfies RequestHandler,
};
