import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error-handler.js';
import type { AuthCodePurpose } from '../models/auth.types.js';

const labels: Record<AuthCodePurpose, string> = {
  EMAIL_VERIFICATION: 'confirmar tu correo',
  PASSWORD_RESET: 'recuperar tu contraseña',
  IDENTITY_VERIFICATION: 'verificar tu identidad',
};

const transporter = () =>
  nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth:
      env.SMTP_USER && env.SMTP_PASSWORD
        ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
        : undefined,
  });

const send = async (options: Parameters<ReturnType<typeof transporter>['sendMail']>[0]) => {
  try {
    await transporter().sendMail(options);
  } catch (error) {
    console.error('No se pudo enviar el correo:', error instanceof Error ? error.message : error);
    throw new AppError(502, 'No se pudo enviar el correo. Intenta nuevamente más tarde.');
  }
};

export function assertMailConfigured() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD) {
    throw new AppError(
      503,
      'El envío de correo todavía no está configurado. Contacta al administrador.',
    );
  }
}

export async function deliverAuthCode(email: string, purpose: AuthCodePurpose, code: string) {
  assertMailConfigured();

  await send({
    from: env.SMTP_FROM,
    to: email,
    subject: `Código de seguridad de GanadoIA: ${code}`,
    text: `Usa el código ${code} para ${labels[purpose]}. Expira en ${env.AUTH_CODE_TTL_MINUTES} minutos. Si no lo solicitaste, ignora este mensaje.`,
  });
}

export async function deliverWelcomeCredentials(
  email: string,
  temporaryPassword: string,
  verificationCode: string,
) {
  assertMailConfigured();
  await send({
    from: env.SMTP_FROM,
    to: email,
    subject: 'Bienvenido a GanadoIA: acceso temporal',
    text: [
      'Tu cuenta de GanadoIA fue creada.',
      `Contraseña temporal: ${temporaryPassword}`,
      `Código para verificar tu correo: ${verificationCode}`,
      `El código expira en ${env.AUTH_CODE_TTL_MINUTES} minutos.`,
      'Al iniciar sesión deberás crear una contraseña personal.',
      'Si no solicitaste esta cuenta, ignora este mensaje.',
    ].join('\n\n'),
  });
}

export async function deliverRanchInvitation(email: string, ranchName: string, roleName: string) {
  assertMailConfigured();
  await send({
    from: env.SMTP_FROM,
    to: email,
    subject: `Invitación a ${ranchName} en GanadoIA`,
    text: [
      `Fuiste invitado a formar parte del rancho ${ranchName}.`,
      `Rol asignado: ${roleName}.`,
      'Ingresa a GanadoIA con tu cuenta actual para acceder al nuevo rancho.',
      'Si no reconoces esta invitación, puedes ignorar este mensaje.',
    ].join('\n\n'),
  });
}
