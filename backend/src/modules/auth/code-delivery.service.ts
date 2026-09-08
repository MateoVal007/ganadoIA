import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/error-handler.js';
import type { AuthCodePurpose } from './auth.types.js';

const labels: Record<AuthCodePurpose, string> = {
  EMAIL_VERIFICATION: 'confirmar tu correo',
  PASSWORD_RESET: 'recuperar tu contraseña',
  IDENTITY_VERIFICATION: 'verificar tu identidad',
};

export async function deliverAuthCode(email: string, purpose: AuthCodePurpose, code: string) {
  if (!env.SMTP_HOST) {
    if (env.NODE_ENV === 'production') {
      throw new AppError(503, 'El servicio de correo no está configurado.');
    }
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth:
      env.SMTP_USER && env.SMTP_PASSWORD
        ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
        : undefined,
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: `Código de seguridad de GanadoIA: ${code}`,
    text: `Usa el código ${code} para ${labels[purpose]}. Expira en ${env.AUTH_CODE_TTL_MINUTES} minutos. Si no lo solicitaste, ignora este mensaje.`,
  });
}
