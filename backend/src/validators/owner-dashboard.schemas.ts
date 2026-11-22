import { z } from 'zod';
import { isRasterImage } from './image.ts';
import {
  animalIdentifier,
  businessName,
  checkPhone,
  newAccountEmail,
  personName,
  phoneSchema,
  productionTypeSchema,
} from './auth.schemas.ts';
import {
  birthDateSchema,
  monetaryValue,
  inventoryQuantity,
  cattleWeight,
  decimalNumber,
  recordId,
  recordName,
} from './record-validation.ts';

export const animalSchema = z.object({
  earTag: animalIdentifier('La caravana'),
  sex: z.enum(['MALE', 'FEMALE']),
  breed: recordName(120),
  birthDate: birthDateSchema.optional(),
  initialWeight: cattleWeight.optional(),
  zoneId: z.number().int().positive().optional(),
  estimatedValue: monetaryValue.optional(),
});
export const animalsSchema = z.object({
  animals: z.array(animalSchema).min(1).max(1000),
  ranchId: z.number().int().positive(),
});
export const zoneSchema = z.object({
  name: businessName('El nombre de la zona'),
  zoneType: z.enum(['WATER', 'FEEDING', 'CORRAL', 'GRAZING', 'VETERINARY', 'ISOLATION', 'OTHER']),
  capacity: z.number().int().positive().max(100000).optional(),
  description: z.string().trim().max(1000).optional(),
});
export const invitationSchema = z.object({
  email: newAccountEmail,
  role: z.enum(['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER']),
});
export const ranchId = recordId;
export const animalLifecycleSchema = z.object({ ranchId });
export const movementSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    originZoneId: ranchId.nullable(),
    destinationZoneId: ranchId,
    date: z.string().datetime(),
    reason: z.string().trim().min(2).max(255),
  })
  .refine((input) => new Date(input.date).getTime() <= Date.now() + 5 * 60 * 1000, {
    path: ['date'],
    message: 'La fecha del movimiento no puede estar en el futuro.',
  });
export const veterinaryCompletionSchema = z.object({ ranchId });
export const invitationResponseSchema = z.object({ accept: z.boolean() });
export const weightSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    weight: cattleWeight,
    date: z.string().datetime(),
    method: z.string().trim().max(100).optional(),
    observations: z.string().trim().max(1000).optional(),
  })
  .refine((input) => new Date(input.date).getTime() <= Date.now() + 5 * 60 * 1000, {
    path: ['date'],
    message: 'La fecha del pesaje no puede estar en el futuro.',
  });
export const vaccinationSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    vaccineName: recordName(150),
    applicationDate: z.string().datetime(),
    dose: decimalNumber(2).positive().max(10000),
    nextDoseDate: z.string().date().optional(),
    route: z.string().trim().max(100).optional(),
    observations: z.string().trim().max(1000).optional(),
  })
  .superRefine((input, context) => {
    const application = new Date(input.applicationDate);
    if (application.getTime() > Date.now())
      context.addIssue({
        code: 'custom',
        path: ['applicationDate'],
        message: 'La fecha de aplicación no puede estar en el futuro.',
      });
    if (input.nextDoseDate && input.nextDoseDate <= input.applicationDate.slice(0, 10))
      context.addIssue({
        code: 'custom',
        path: ['nextDoseDate'],
        message: 'La próxima dosis debe ser posterior a la aplicación.',
      });
  });
const validTreatmentStart = (input: { startDate: string; status: string }) =>
  !['ACTIVE', 'COMPLETED'].includes(input.status) ||
  input.startDate <= new Date().toISOString().slice(0, 10);
const futureTreatmentError = {
  path: ['startDate'],
  message: 'Un tratamiento futuro debe quedar planificado o cancelado.',
};

export const treatmentSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    treatmentNames: z
      .array(recordName(150))
      .min(1)
      .max(20)
      .refine(
        (names) => new Set(names.map((name) => name.toLowerCase())).size === names.length,
        'Hay tratamientos repetidos.',
      ),
    description: z.string().trim().max(2000).optional(),
    startDate: z.string().date(),
    endDate: z.string().date().optional(),
    status: z.enum(['PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED']),
    observations: z.string().trim().max(2000).optional(),
  })
  .refine((input) => !input.endDate || input.endDate >= input.startDate, {
    path: ['endDate'],
    message: 'La fecha final debe ser igual o posterior a la inicial.',
  })
  .refine(validTreatmentStart, futureTreatmentError);
export const financeSchema = z.object({
  ranchId,
  type: z.enum(['INCOME', 'EXPENSE']),
  category: recordName(120),
  amount: decimalNumber(2).positive().max(999_999_999_999.99),
  currency: z.enum(['BOB', 'ARS', 'MXN', 'CLP', 'USD']),
  date: z
    .string()
    .datetime()
    .refine(
      (value) => Date.parse(value) <= Date.now() + 5 * 60_000,
      'El movimiento financiero no puede estar en el futuro.',
    ),
  description: z.string().trim().max(255).optional(),
});
export const inventorySchema = z.object({
  ranchId,
  code: z
    .string()
    .trim()
    .max(100)
    .regex(/^[\p{L}\d][\p{L}\d ./_-]*$/u, 'El código de inventario no es válido.'),
  name: recordName(150),
  category: z.literal('FOOD'),
  unit: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .regex(/^[\p{L}\p{N}][\p{L}\p{N} ./_-]*$/u, 'La unidad no es válida.'),
  quantity: inventoryQuantity,
  minimumStock: inventoryQuantity.optional(),
  unitCost: monetaryValue.optional(),
  description: z.string().trim().max(2000).optional(),
});
const ranchLocation = (message: string) =>
  z
    .string({ error: message })
    .trim()
    .min(1, message)
    .max(100, message)
    .refine((value) => !/[<>\p{C}]/u.test(value), message);

export const ranchSchema = z.object({
  name: businessName('El nombre del rancho'),
  country: z.enum(['Bolivia', 'Argentina', 'México', 'Chile'], {
    error: 'Selecciona el país de la cuenta.',
  }),
  department: ranchLocation('Selecciona un departamento, estado o provincia válido.'),
  city: ranchLocation('Selecciona una ciudad o municipio válido.'),
  surface: z
    .number({ error: 'La superficie debe ser un número.' })
    .positive()
    .max(1_000_000)
    .refine(
      (value) => Number(value.toFixed(2)) === value,
      'La superficie admite hasta 2 decimales.',
    )
    .optional(),
  productionType: productionTypeSchema,
});
export const ranchUpdateSchema = ranchSchema.extend({ ranchId: z.number().int().positive() });
export type RanchInput = z.infer<typeof ranchSchema>;

export const fieldReportSchema = z.object({
  ranchId,
  description: z.string().trim().min(3).max(5000),
  imageData: z
    .string()
    .max(4_500_000)
    .refine((v) => isRasterImage(v), 'El archivo debe ser una imagen.')
    .optional(),
});
export const feedingPlanSchema = z
  .object({
    ranchId,
    name: recordName(150),
    objective: z.enum([
      'MAINTENANCE',
      'GROWTH',
      'FATTENING',
      'REPRODUCTION',
      'MILK',
      'RECOVERY',
      'OTHER',
    ]),
    startDate: z.string().date().optional(),
    endDate: z.string().date().optional(),
    description: z.string().trim().max(2000).optional(),
    status: z.enum(['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED']).optional(),
    // Ración diaria por animal de cada producto del inventario.
    items: z
      .array(
        z.object({
          inventoryItemId: z.number().int().positive(),
          dailyQuantity: decimalNumber(3).positive().max(100000),
        }),
      )
      .max(30)
      .optional(),
    zoneIds: z.array(z.number().int().positive()).max(200).optional(),
  })
  .refine((input) => !input.endDate || !input.startDate || input.endDate >= input.startDate, {
    path: ['endDate'],
    message: 'La fecha final debe ser igual o posterior a la inicial.',
  });
export const planChangeSchema = z.object({
  planCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,60}$/),
  billingPeriod: z.enum(['MONTHLY', 'ANNUAL']),
  ranchId,
});
export const planCountrySchema = z
  .enum(['Bolivia', 'Argentina', 'México', 'Mexico', 'Chile'])
  .optional();
export const profileSchema = z
  .object({
    firstName: personName('El nombre'),
    lastName: personName('El apellido'),
    phone: z.union([phoneSchema, z.literal('')]).optional(),
    country: z.enum(['Bolivia', 'Argentina', 'México', 'Chile']).optional(),
    profileImageData: z
      .string()
      .max(4_500_000)
      .refine((value) => isRasterImage(value), 'El archivo debe ser una imagen.')
      .optional(),
  })
  .superRefine((input, ctx) => {
    if (input.phone && !input.country)
      ctx.addIssue({
        code: 'custom',
        path: ['country'],
        message: 'Selecciona el país del teléfono.',
      });
    checkPhone(input, ctx);
  });
// Zod 4 no permite omit sobre esquemas refinados. Los esquemas de edición se
// declaran explícitamente para conservar la validación sin evaluarla al arrancar.
export const weightUpdateSchema = z
  .object({
    ranchId,
    weight: cattleWeight,
    date: z.string().datetime(),
    method: z.string().trim().max(100).optional(),
    observations: z.string().trim().max(1000).optional(),
  })
  .refine((input) => new Date(input.date).getTime() <= Date.now() + 5 * 60 * 1000, {
    path: ['date'],
    message: 'La fecha del pesaje no puede estar en el futuro.',
  });
export const vaccinationUpdateSchema = z
  .object({
    ranchId,
    vaccineName: recordName(150),
    applicationDate: z.string().datetime(),
    dose: decimalNumber(2).positive().max(10000),
    nextDoseDate: z.string().date().optional(),
    route: z.string().trim().max(100).optional(),
    observations: z.string().trim().max(1000).optional(),
  })
  .superRefine((input, context) => {
    const application = new Date(input.applicationDate);
    if (application.getTime() > Date.now())
      context.addIssue({
        code: 'custom',
        path: ['applicationDate'],
        message: 'La fecha de aplicación no puede estar en el futuro.',
      });
    if (input.nextDoseDate && input.nextDoseDate <= input.applicationDate.slice(0, 10))
      context.addIssue({
        code: 'custom',
        path: ['nextDoseDate'],
        message: 'La próxima dosis debe ser posterior a la aplicación.',
      });
  });
export const treatmentUpdateSchema = z
  .object({
    ranchId,
    name: recordName(150),
    description: z.string().trim().max(2000).optional(),
    startDate: z.string().date(),
    endDate: z.string().date().optional(),
    status: z.enum(['PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED']),
    observations: z.string().trim().max(2000).optional(),
  })
  .refine((input) => !input.endDate || input.endDate >= input.startDate, {
    path: ['endDate'],
    message: 'La fecha final debe ser igual o posterior a la inicial.',
  })
  .refine(validTreatmentStart, futureTreatmentError);
export const recordSchemas = {
  animals: animalSchema.omit({ initialWeight: true }).extend({ ranchId }),
  zones: zoneSchema.extend({ ranchId }),
  fieldReports: fieldReportSchema,
  vaccinations: vaccinationUpdateSchema,
  treatments: treatmentUpdateSchema,
  finances: financeSchema,
  inventory: inventorySchema,
  feeding: feedingPlanSchema,
} as const;
