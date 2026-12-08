import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { authRepository } from '../models/auth.model.js';
import { sessionHash, passwordVersion } from './session.service.js';
import { signSessionToken } from './access-token.js';
import { normalizeCountry } from '../infrastructure/exchange-rates.js';
import {
  MEMBER_LOCKED_CODE,
  MEMBER_LOCKED_MESSAGE,
  subscriptionAccess,
} from './subscription-access.service.js';
import type { AuthCodePurpose, AuthCodeRecord, UserRecord } from '../models/auth.types.js';
import {
  assertMailConfigured,
  deliverAuthCode,
  deliverWelcomeCredentials,
} from './code-delivery.service.js';

const BCRYPT_ROUNDS = 12;
// Hash de referencia para que el login tarde lo mismo exista o no el correo (no revela cuentas).
const dummyPasswordHash = bcrypt.hash(crypto.randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

const publicUser = async (user: UserRecord) => ({
  id: user.id,
  firstName: user.first_name,
  lastName: user.last_name,
  email: user.email,
  phone: user.phone,
  country: user.country,
  profileImageData: user.profile_image_data,
  emailVerified: Boolean(user.email_verified_at),
  mustChangePassword: Boolean(user.must_change_password),
  onboardingCompleted: Boolean(user.onboarding_completed),
  role: await authRepository.findGlobalRole(user.id),
  status: user.status,
  // El propietario con la suscripción vencida solo puede usar la pantalla de pago.
  subscriptionLocked: (await subscriptionAccess.state(user.id)).ownerLocked,
});

const generateCode = () => crypto.randomInt(100000, 1000000).toString();

const issueCode = async (userId: number, purpose: AuthCodePurpose) => {
  const code = generateCode();
  const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);
  const expiresAt = new Date(Date.now() + env.AUTH_CODE_TTL_MINUTES * 60_000);
  await authRepository.createCode(userId, purpose, codeHash, expiresAt);
  return code;
};

const validateCode = async (record: AuthCodeRecord | null, code: string) => {
  if (!record || record.consumed_at || record.expires_at.getTime() <= Date.now()) {
    throw new AppError(400, 'El código no es válido o ha expirado.');
  }
  if (record.attempts >= record.max_attempts) {
    throw new AppError(429, 'El código superó el máximo de intentos.');
  }
  await authRepository.incrementCodeAttempts(record.id);
  if (!(await bcrypt.compare(code, record.code_hash))) {
    throw new AppError(400, 'El código no es correcto.');
  }
  return record;
};

// Contraseña temporal aleatoria (antes se derivaba del nombre y el teléfono y era adivinable).
const temporaryPassword = () => `Ganado-${crypto.randomBytes(6).toString('hex')}!Aa1`;

const signAccessToken = (user: UserRecord) =>
  signSessionToken(
    { email: user.email, purpose: 'access', version: passwordVersion(user.password_hash) },
    env.JWT_SECRET,
    {
      subject: String(user.id),
      jwtid: crypto.randomUUID(),
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    },
    env.JWT_SHORT_SESSION_USER_IDS.split(',').includes(String(user.id))
      ? env.JWT_SHORT_SESSION_SECONDS
      : undefined,
  );

export const authService = {
  async register(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    country?: string;
  }) {
    if (await authRepository.findUserByEmail(input.email)) {
      throw new AppError(409, 'Ya existe una cuenta con ese correo.');
    }
    assertMailConfigured();
    const generatedPassword = temporaryPassword();
    const passwordHash = await bcrypt.hash(generatedPassword, BCRYPT_ROUNDS);
    const userId = await authRepository.createUser({
      ...input,
      passwordHash,
      mustChangePassword: true,
    });
    try {
      const code = await issueCode(userId, 'EMAIL_VERIFICATION');
      await deliverWelcomeCredentials(input.email, generatedPassword, code);
      return { message: 'Cuenta creada. Revisa tu correo para obtener el acceso temporal.' };
    } catch (error) {
      await authRepository.deleteUser(userId);
      throw error;
    }
  },

  async verifyEmail(email: string, code: string) {
    const user = await authRepository.findUserByEmail(email);
    if (!user) throw new AppError(400, 'El código no es válido o ha expirado.');
    if (user.email_verified_at) return { message: 'El correo ya estaba verificado.' };
    const record = await validateCode(
      await authRepository.findActiveCode(user.id, 'EMAIL_VERIFICATION'),
      code,
    );
    await authRepository.markEmailVerified(user.id, record.id);
    return { message: 'Correo verificado correctamente.' };
  },

  async resendEmailVerification(email: string) {
    const user = await authRepository.findUserByEmail(email);
    if (!user || user.email_verified_at)
      return { message: 'Si la cuenta requiere verificación, se envió un código.' };
    const code = await issueCode(user.id, 'EMAIL_VERIFICATION');
    await deliverAuthCode(user.email, 'EMAIL_VERIFICATION', code);
    return { message: 'Si la cuenta requiere verificación, se envió un código.' };
  },

  async login(email: string, password: string) {
    const user = await authRepository.findUserByEmail(email);
    // Un espacio escrito sin querer al inicio o al final no debe impedir el ingreso: si la
    // contraseña tal cual no coincide, se prueba sin esos espacios.
    const trimmed = password.trim();
    const matches =
      !!user &&
      ((await bcrypt.compare(password, user.password_hash)) ||
        (trimmed !== password && (await bcrypt.compare(trimmed, user.password_hash))));
    if (!user) await bcrypt.compare(password, await dummyPasswordHash);
    if (!user || !matches) {
      throw new AppError(401, 'Correo o contraseña incorrectos.');
    }
    if (!user.email_verified_at && !user.must_change_password)
      throw new AppError(403, 'Debes confirmar tu correo.');
    if (user.status !== 'ACTIVE') throw new AppError(403, 'Tu cuenta no está activa.');
    if ((await subscriptionAccess.state(user.id)).memberLocked)
      throw new AppError(403, MEMBER_LOCKED_MESSAGE, MEMBER_LOCKED_CODE);
    return { accessToken: signAccessToken(user), user: await publicUser(user) };
  },

  async requestPasswordReset(email: string) {
    const user = await authRepository.findUserByEmail(email);
    if (!user) return { message: 'Si el correo existe, se envió un código de recuperación.' };
    const code = await issueCode(user.id, 'PASSWORD_RESET');
    await deliverAuthCode(user.email, 'PASSWORD_RESET', code);
    return {
      message: 'Si el correo existe, se envió un código de recuperación.',
    };
  },

  async verifyPasswordReset(email: string, code: string) {
    const user = await authRepository.findUserByEmail(email);
    if (!user) throw new AppError(400, 'El código no es válido o ha expirado.');
    const record = await validateCode(
      await authRepository.findActiveCode(user.id, 'PASSWORD_RESET'),
      code,
    );
    const resetToken = jwt.sign({ purpose: 'password-reset', codeId: record.id }, env.JWT_SECRET, {
      subject: String(user.id),
      expiresIn: '10m',
    });
    return { resetToken };
  },

  async resetPassword(resetToken: string, newPassword: string) {
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(resetToken, env.JWT_SECRET, {
        algorithms: ['HS256'],
      }) as jwt.JwtPayload;
    } catch {
      throw new AppError(400, 'La autorización de recuperación expiró.');
    }
    if (
      payload.purpose !== 'password-reset' ||
      !payload.sub ||
      typeof payload.codeId !== 'number'
    ) {
      throw new AppError(400, 'La autorización de recuperación no es válida.');
    }
    const record = await authRepository.findActiveCode(Number(payload.sub), 'PASSWORD_RESET');
    if (!record || record.id !== payload.codeId)
      throw new AppError(400, 'La autorización ya fue utilizada.');
    await authRepository.resetPassword(
      Number(payload.sub),
      await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
      record.id,
    );
    return { message: 'Contraseña actualizada correctamente.' };
  },

  /** currentToken: la sesión desde la que se cambia la contraseña, que sigue abierta. */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    currentToken: string | null = null,
  ) {
    const user = await authRepository.findUserById(userId);
    if (user?.must_change_password && !user.email_verified_at) {
      throw new AppError(403, 'Primero debes verificar tu correo electrónico.');
    }
    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      throw new AppError(400, 'La contraseña actual no es correcta.');
    }
    if (await bcrypt.compare(newPassword, user.password_hash)) {
      throw new AppError(400, 'La contraseña nueva debe ser diferente.');
    }
    await authRepository.changePassword(
      user.id,
      user.password_hash,
      await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
      currentToken ? sessionHash(currentToken) : null,
    );
    return { message: 'Contraseña actualizada correctamente.' };
  },

  async requestIdentityVerification(userId: number) {
    const user = await authRepository.findUserById(userId);
    if (!user) throw new AppError(404, 'Usuario no encontrado.');
    const code = await issueCode(user.id, 'IDENTITY_VERIFICATION');
    await deliverAuthCode(user.email, 'IDENTITY_VERIFICATION', code);
    return { message: 'Código enviado a tu correo electrónico.' };
  },

  async verifyIdentity(userId: number, code: string) {
    const record = await validateCode(
      await authRepository.findActiveCode(userId, 'IDENTITY_VERIFICATION'),
      code,
    );
    await authRepository.consumeCode(record.id);
    return { message: 'Identidad verificada.', identityVerified: true };
  },

  async completeOnboarding(
    userId: number,
    input: Parameters<typeof authRepository.saveOnboarding>[1],
  ) {
    const user = await authRepository.findUserById(userId);
    if (!user) throw new AppError(404, 'Usuario no encontrado.');
    if (user.onboarding_completed)
      return { message: 'Configuración inicial completada.', onboardingCompleted: true };
    if (input.collaborators.some((item) => item.email === user.email.toLowerCase()))
      throw new AppError(400, 'No puedes invitarte a ti mismo como colaborador.');
    // El primer rancho queda en el país con el que se registró la cuenta.
    if (user.country && normalizeCountry(input.country) !== normalizeCountry(user.country))
      throw new AppError(
        400,
        `Tu cuenta está registrada en ${normalizeCountry(user.country)}: tu rancho debe estar en ese país.`,
      );
    await authRepository.saveOnboarding(userId, input);
    return { message: 'Configuración inicial completada.', onboardingCompleted: true };
  },
};
