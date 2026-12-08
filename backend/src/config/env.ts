import { config } from 'dotenv';
import { z } from 'zod';

config({ path: new URL('../../../.env', import.meta.url) });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  API_PUBLIC_URL: z.string().url().optional(),
  RENDER_EXTERNAL_URL: z.string().url().optional(),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_NAME: z.string().default('ganado_ia'),
  DB_USER: z.string().default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  DB_SSL_REJECT_UNAUTHORIZED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  DB_SSL_CA_PATH: z.string().optional(),
  JWT_SECRET: z.string().min(16).default('development-only-secret'),
  JWT_EXPIRES_IN: z.string().default('365d'),
  // Política opcional para cuentas que requieren sesiones breves (p. ej., una cuenta de QA).
  // Solo el operador del servidor puede elegirlas; el cliente no puede alterar el TTL.
  JWT_SHORT_SESSION_USER_IDS: z
    .string()
    .regex(/^$|^\d+(?:,\d+)*$/)
    .default(''),
  JWT_SHORT_SESSION_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
  AUTH_CODE_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default('GanadoIA <no-reply@ganadoia.local>'),
  BREVO_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-flash-lite-latest'),
  GEMINI_FALLBACK_MODEL: z.string().default('gemini-flash-latest'),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  DB_SSL_CA: z.string().optional(),
  DB_POOL_LIMIT: z.coerce.number().int().min(1).max(200).default(10),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(1),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(10).default(600),
});

export const env = envSchema.parse(process.env);

// En producción no se puede arrancar con el secreto de ejemplo: cualquiera podría firmar sesiones.
if (env.NODE_ENV === 'production') {
  if (env.JWT_SECRET.trim().length < 32 || env.JWT_SECRET === 'replace_with_a_secure_random_value')
    throw new Error('Define un JWT_SECRET propio de al menos 32 caracteres en producción.');
  if (env.DB_SSL && !env.DB_SSL_REJECT_UNAUTHORIZED)
    throw new Error('La conexión TLS a MySQL debe verificar el certificado del servidor.');
}
