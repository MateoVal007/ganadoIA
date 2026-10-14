import { z } from 'zod';
import { birthDateSchema, monetaryValue } from './record-validation.js';

const email = z
  .string()
  .trim()
  .email('Ingresa un correo electrónico válido.')
  .max(191, 'El correo no puede superar 191 caracteres.')
  .transform((value) => value.toLowerCase());
const password = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .max(72, 'La contraseña no puede superar 72 caracteres.')
  .regex(/[a-z]/, 'Debe contener una minúscula.')
  .regex(/[A-Z]/, 'Debe contener una mayúscula.')
  .regex(/\d/, 'Debe contener un número.');
const code = z.string().regex(/^\d{6}$/, 'El código debe contener exactamente 6 números.');
const personName = (field: string) =>
  z
    .string()
    .trim()
    .min(2, `${field} debe tener al menos 2 caracteres.`)
    .max(100)
    .regex(/^[\p{L}][\p{L}\s'-]*$/u, `${field} contiene caracteres no permitidos.`);

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[+]?\d[\d\s-]{5,18}\d$/, 'Ingresa un teléfono válido.')
  .refine(
    (value) => value.replace(/\D/g, '').length <= 15,
    'El teléfono no puede superar 15 dígitos.',
  );

export const registerSchema = z
  .object({
    firstName: personName('El nombre'),
    lastName: personName('El apellido'),
    email,
    phone: phoneSchema,
    country: z.enum(['Bolivia', 'Argentina', 'México'], {
      message: 'El país debe ser Bolivia, Argentina o México.',
    }),
  })
  .superRefine((input, context) => {
    const prefix = { Bolivia: '+591', Argentina: '+54', México: '+52' }[input.country];
    if (!input.phone.startsWith(prefix)) {
      context.addIssue({
        code: 'custom',
        path: ['phone'],
        message: `El teléfono debe usar el código ${prefix}.`,
      });
    }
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
export const onboardingSchema = z.object({
  organizationName: z.string().trim().min(2).max(150),
  ranchName: z.string().trim().min(2).max(150),
  country: z.enum(['Bolivia', 'Argentina', 'México', 'Chile']),
  department: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  surface: z.string().trim().max(40).optional().default(''),
  productionType: z.string().trim().min(2).max(100),
  planCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,60}$/)
    .default('BASIC'),
  zones: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(150),
        zoneType: z.enum([
          'WATER',
          'FEEDING',
          'CORRAL',
          'GRAZING',
          'VETERINARY',
          'ISOLATION',
          'OTHER',
        ]),
        capacity: z.number().int().positive().max(100000).optional(),
        description: z.string().trim().max(1000).optional(),
      }),
    )
    .max(100),
  animals: z
    .array(
      z.object({
        code: z.string().trim().min(1).max(100),
        earTag: z.string().trim().min(1).max(100),
        breed: z.string().trim().min(1).max(120),
        sex: z.enum(['Hembra', 'Macho']),
        birthDate: birthDateSchema.optional(),
        initialWeight: z.number().positive().max(2000).optional(),
        zoneEntryId: z.string().uuid().optional(),
        estimatedValue: monetaryValue.optional(),
      }),
    )
    .max(1000),
  collaborators: z.array(z.object({ email, role: z.string().trim().min(1).max(100) })).max(100),
});
