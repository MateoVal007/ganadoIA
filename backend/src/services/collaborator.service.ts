import { collaboratorModel } from '../models/collaborator.model.js';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { authRepository } from '../models/auth.model.js';
import {
  assertMailConfigured,
  deliverRanchInvitation,
  deliverWelcomeCredentials,
} from './code-delivery.service.js';

const roleNames = {
  CO_OWNER: 'Co-Propietario',
  VETERINARIAN: 'Veterinario',
  FIELD_COLLABORATOR: 'Colaborador',
  PARTNER: 'Socio',
} as const;
const temporaryPassword = () => `Ganado-${crypto.randomBytes(4).toString('hex')}!Aa1`;
const verificationCode = () => crypto.randomInt(100000, 1000000).toString();

export const collaboratorService = {
  async invite(inviterId: number, input: { email: string; role: keyof typeof roleNames }) {
    assertMailConfigured();
    const roleName = roleNames[input.role];
    const { context, role } = await collaboratorModel.invitationContext(inviterId, roleName);
    let user = await authRepository.findUserByEmail(input.email);
    let created = false;
    let password = '';
    let code = '';
    if (user) {
      await collaboratorModel.checkExistingRole(user.id, roleName);
    } else {
      password = temporaryPassword();
      code = verificationCode();
      const local =
        (input.email.split('@')[0] ?? '').replace(/[^a-zA-Z0-9]/g, ' ').trim() || 'Usuario';
      const userId = await authRepository.createUser({
        firstName: local.slice(0, 100),
        lastName: 'Invitado',
        email: input.email,
        country: String(context.country),
        passwordHash: await bcrypt.hash(password, 12),
        mustChangePassword: true,
      });
      await collaboratorModel.completeOnboarding(userId);
      await authRepository.createCode(
        userId,
        'EMAIL_VERIFICATION',
        await bcrypt.hash(code, 12),
        new Date(Date.now() + env.AUTH_CODE_TTL_MINUTES * 60000),
      );
      user = await authRepository.findUserById(userId);
      created = true;
    }
    if (!user) throw new AppError(500, 'No se pudo preparar la cuenta invitada.');
    await collaboratorModel.addMembership(
      context.organizationId,
      context.ranchId,
      user.id,
      inviterId,
      role.id,
      input.email,
      created,
    );
    if (created) await deliverWelcomeCredentials(input.email, password, code);
    else await deliverRanchInvitation(input.email, String(context.ranchName), roleName);
    return {
      message: created
        ? 'Cuenta creada e invitación enviada con credenciales temporales.'
        : 'Invitación enviada a la cuenta existente.',
      role: roleName,
    };
  },
  remove: collaboratorModel.remove,
  respond: collaboratorModel.respond,
};
