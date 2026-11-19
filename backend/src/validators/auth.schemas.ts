import { z } from 'zod';
import { birthDateSchema, monetaryValue } from './record-validation.js';

const email = z
  .string()
  .trim()
  .email('Ingresa un correo electrónico válido.')
  .max(191, 'El correo no puede superar 191 caracteres.')
  .transform((value) => value.toLowerCase());

// Servicios de correo desechable: se usan para crear cuentas falsas o invitar sin dueño real.
// La misma lista vive en frontend/src/utils/register-validation.ts.
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'yopmail.com',
  'guerrillamail.com',
  'sharklasers.com',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'throwawaymail.com',
  'getnada.com',
  'trashmail.com',
  'maildrop.cc',
  'dispostable.com',
  'fakeinbox.com',
  'mohmal.com',
]);
/** Correo para una cuenta o invitación nueva: además del formato, no puede ser desechable. */
const newAccountEmail = email.refine(
  (value) => !DISPOSABLE_DOMAINS.has(value.split('@')[1] ?? ''),
  'No se aceptan correos temporales. Usa un correo personal o de trabajo.',
);
const password = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .max(72, 'La contraseña no puede superar 72 caracteres.')
  .regex(/[a-z]/, 'Debe contener una minúscula.')
  .regex(/[A-Z]/, 'Debe contener una mayúscula.')
  .regex(/\d/, 'Debe contener un número.');
const code = z.string().regex(/^\d{6}$/, 'El código debe contener exactamente 6 números.');
// Las mismas reglas viven en frontend/src/utils/register-validation.ts; si cambias una, cambia ambas.
const personName = (field: string) =>
  z
    .string()
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(2, `${field} debe tener al menos 2 letras.`)
        .max(50, `${field} no puede superar 50 caracteres.`)
        .regex(/^\p{L}+(?:[ '-]\p{L}+)*$/u, `${field} solo puede contener letras y espacios.`)
        .refine(
          (value) => !/(\p{L})\1\1/iu.test(value),
          `${field} no puede repetir la misma letra 3 veces seguidas.`,
        )
        .refine((value) => /[aeiouáéíóúüàèìòùâêîôû]/i.test(value), `${field} no parece válido.`)
        .refine(
          (value) => value.split(' ').length <= 4,
          `${field} no puede tener más de 4 palabras.`,
        )
        .refine(
          (value) => value.split(' ').every((word) => word.length <= 20),
          `${field} tiene una palabra demasiado larga.`,
        ),
    );

/** Código de país y dígitos del número local que acepta cada país. */
const phoneRules = {
  Bolivia: { prefix: '+591', digits: 8 },
  Argentina: { prefix: '+54', digits: 10 },
  México: { prefix: '+52', digits: 10 },
  Chile: { prefix: '+56', digits: 9 },
} as const;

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
    email: newAccountEmail,
    phone: phoneSchema,
    country: z.enum(['Bolivia', 'Argentina', 'México', 'Chile'], {
      message: 'El país debe ser Bolivia, Argentina, México o Chile.',
    }),
  })
  .superRefine((input, context) => {
    const { prefix, digits } = phoneRules[input.country];
    const phone = input.phone.replace(/[\s-]/g, '');
    const local = phone.slice(prefix.length);
    const fail = (message: string) =>
      context.addIssue({ code: 'custom', path: ['phone'], message });
    if (!phone.startsWith(prefix)) return fail(`El teléfono debe usar el código ${prefix}.`);
    if (!/^\d+$/.test(local) || local.length !== digits)
      return fail(`El número debe tener exactamente ${digits} dígitos.`);
    if (/^(\d)\1+$/.test(local)) return fail('Ingresa un número de teléfono real.');
    if (input.country === 'Bolivia' && !/^[67]/.test(local))
      fail('En Bolivia el celular debe empezar con 6 o 7.');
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
// Las mismas reglas viven en frontend/src/utils/onboarding-validation.ts; si cambias una, cambia ambas.
const businessName = (field: string) =>
  z
    .string()
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(3, `${field} debe tener al menos 3 caracteres.`)
        .max(100, `${field} no puede superar 100 caracteres.`)
        .regex(
          /^[\p{L}\d][\p{L}\d .,&'()/-]*$/u,
          `${field} solo puede contener letras, números, espacios y . , & ' ( ) / -`,
        )
        .refine((value) => /^\p{L}/u.test(value), `${field} debe empezar con una letra.`)
        .refine(
          (value) => (value.match(/\p{L}/gu) ?? []).length >= 3,
          `${field} debe tener al menos 3 letras.`,
        )
        .refine(
          (value) => (value.match(/\d/g) ?? []).length <= 6,
          `${field} no puede tener más de 6 números.`,
        )
        .refine(
          (value) => (value.match(/[.,&'()/-]/g) ?? []).length <= 4,
          `${field} no puede tener más de 4 signos.`,
        )
        .refine(
          (value) => !/[.,&'(/-][.,&'()/-]|\)[&'(/-]/.test(value),
          `${field} no puede tener dos signos seguidos.`,
        )
        .refine(
          (value) => !/(\p{L})\1\1/iu.test(value),
          `${field} no puede repetir la misma letra 3 veces seguidas.`,
        ),
    );
const freeText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `La descripción no puede superar ${max} caracteres.`)
    .refine(
      (value) => !/[<>{}[\]\\^`|~$]/.test(value),
      'La descripción contiene símbolos no permitidos.',
    )
    .refine(
      (value) => !value || (value.length >= 5 && (value.match(/\p{L}/gu) ?? []).length >= 3),
      'La descripción es muy corta: escribe al menos unas palabras o déjala vacía.',
    );
const animalIdentifier = (field: string) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .min(2, `${field} debe tener al menos 2 caracteres.`)
    .max(20, `${field} no puede superar 20 caracteres.`)
    .regex(
      /^[A-Z\d]+(?:[/-][A-Z\d]+)*$/,
      `${field} solo puede contener letras, números, / y - (sin empezar, terminar ni repetir signos).`,
    )
    .refine((value) => /\d/.test(value), `${field} debe incluir al menos un número.`);

export const onboardingSchema = z.object({
  organizationName: businessName('El nombre de la organización'),
  ranchName: businessName('El nombre del rancho'),
  country: z.enum(['Bolivia', 'Argentina', 'México', 'Chile']),
  department: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  surface: z
    .string()
    .trim()
    .refine(
      (value) =>
        !value || (/^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 1e6),
      'La superficie debe ser un número mayor a 0 y hasta 1.000.000 hectáreas.',
    )
    .optional()
    .default(''),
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
        name: businessName('El nombre de la zona'),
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
        description: freeText(500).optional(),
      }),
    )
    .max(100),
  animals: z
    .array(
      z.object({
        code: animalIdentifier('El código'),
        earTag: animalIdentifier('La caravana'),
        breed: z.string().trim().min(1).max(120),
        sex: z.enum(['Hembra', 'Macho']),
        birthDate: birthDateSchema.optional(),
        initialWeight: z
          .number()
          .min(10, 'El peso debe estar entre 10 y 2000 kg.')
          .max(2000, 'El peso debe estar entre 10 y 2000 kg.')
          .optional(),
        zoneEntryId: z.string().uuid().optional(),
        estimatedValue: monetaryValue.optional(),
      }),
    )
    .max(1000),
  // Solo los roles que el propietario puede asignar: nunca Propietario ni administrador.
  collaborators: z
    .array(
      z.object({
        email: newAccountEmail,
        role: z.enum(['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER'], {
          message: 'El rol del colaborador no es válido.',
        }),
      }),
    )
    .max(50, 'No puedes invitar a más de 50 colaboradores a la vez.')
    .refine(
      (items) => new Set(items.map((item) => item.email)).size === items.length,
      'Hay colaboradores con el mismo correo repetido.',
    ),
});
