import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_NAME: z.string().default('ganado_ia'),
  DB_USER: z.string().default('root'),
  DB_PASSWORD: z.string().default(''),
  JWT_SECRET: z.string().min(16).default('development-only-secret'),
});

export const env = envSchema.parse(process.env);
