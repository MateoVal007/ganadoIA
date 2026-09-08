import { z } from 'zod';

const email = z
  .string()
  .trim()
  .email()
  .transform((value) => value.toLowerCase());
const password = z
  .string()
  .min(8)
  .max(72)
  .regex(/[a-z]/, 'Debe contener una minúscula.')
  .regex(/[A-Z]/, 'Debe contener una mayúscula.')
  .regex(/\d/, 'Debe contener un número.');
const code = z.string().regex(/^\d{6}$/);

export const registerSchema = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  email,
  phone: z.string().trim().max(30).optional(),
  country: z.string().trim().max(100).optional(),
  password,
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });
export const emailSchema = z.object({ email });
export const verifyCodeSchema = z.object({ email, code });
export const resetPasswordSchema = z.object({
  resetToken: z.string().min(1),
  newPassword: password,
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
});
export const identityCodeSchema = z.object({ code });
