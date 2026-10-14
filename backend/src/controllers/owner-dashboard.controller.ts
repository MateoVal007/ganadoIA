import type { RequestHandler } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { OwnerDataError, ownerDashboardRepository } from '../models/owner-dashboard.model.js';
import { jsonView } from '../views/json.view.js';
import { z } from 'zod';
import { collaboratorService } from '../services/collaborator.service.js';
import { roleActionsService } from '../services/role-actions.service.js';
import { phoneSchema } from '../validators/auth.schemas.js';
import {
  birthDateSchema,
  monetaryValue,
  inventoryQuantity,
} from '../validators/record-validation.js';

const animalSchema = z.object({
  code: z.string().trim().min(1).max(100),
  earTag: z.string().trim().min(1).max(100),
  sex: z.enum(['MALE', 'FEMALE']),
  breed: z.string().trim().min(1).max(120),
  birthDate: birthDateSchema.optional(),
  initialWeight: z.number().positive().max(2000).optional(),
  zoneId: z.number().int().positive().optional(),
  estimatedValue: monetaryValue.optional(),
});
const animalsSchema = z.object({
  animals: z.array(animalSchema).min(1).max(1000),
  ranchId: z.number().int().positive(),
});
const zoneSchema = z.object({
  name: z.string().trim().min(2).max(150),
  zoneType: z.enum(['WATER', 'FEEDING', 'CORRAL', 'GRAZING', 'VETERINARY', 'ISOLATION', 'OTHER']),
  capacity: z.number().int().positive().max(100000).optional(),
  description: z.string().trim().max(1000).optional(),
});
const invitationSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(191)
    .transform((value) => value.toLowerCase()),
  role: z.enum(['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER']),
});
const ranchId = z.coerce.number().int().positive();
const animalLifecycleSchema = z.object({ ranchId });
const movementSchema = z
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
const veterinaryCompletionSchema = z.object({ ranchId });
const invitationResponseSchema = z.object({ accept: z.boolean() });
const weightSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    weight: z.number().positive().max(2000),
    date: z.string().datetime(),
    method: z.string().trim().max(100).optional(),
    observations: z.string().trim().max(1000).optional(),
  })
  .refine((input) => new Date(input.date).getTime() <= Date.now() + 5 * 60 * 1000, {
    path: ['date'],
    message: 'La fecha del pesaje no puede estar en el futuro.',
  });
const vaccinationSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    vaccineName: z.string().trim().min(2).max(150),
    applicationDate: z.string().datetime(),
    dose: z.number().positive().max(10000),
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
const treatmentSchema = z
  .object({
    ranchId,
    animalId: ranchId,
    treatmentNames: z.array(z.string().trim().min(2).max(150)).min(1).max(20),
    description: z.string().trim().max(2000).optional(),
    startDate: z.string().date(),
    endDate: z.string().date().optional(),
    status: z.enum(['PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED']),
    observations: z.string().trim().max(2000).optional(),
  })
  .refine((input) => !input.endDate || input.endDate >= input.startDate, {
    path: ['endDate'],
    message: 'La fecha final debe ser igual o posterior a la inicial.',
  });
const financeSchema = z.object({
  ranchId,
  type: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().trim().min(2).max(120),
  amount: z.number().positive().max(999_999_999_999.99),
  currency: z.enum(['BOB', 'ARS', 'MXN', 'CLP', 'USD']),
  date: z.string().datetime(),
  description: z.string().trim().max(255).optional(),
});
const inventorySchema = z.object({
  ranchId,
  code: z.string().trim().min(1).max(100),
  name: z.string().trim().min(2).max(150),
  category: z.literal('FOOD'),
  unit: z.string().trim().min(1).max(30),
  quantity: inventoryQuantity,
  minimumStock: inventoryQuantity.optional(),
  unitCost: monetaryValue.optional(),
  description: z.string().trim().max(2000).optional(),
});
const ranchSchema = z.object({
  name: z.string().trim().min(2).max(150),
  country: z.string().trim().min(2).max(100),
  department: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  surface: z.number().positive().max(100_000_000).optional(),
  productionType: z.enum(['Cría', 'Leche', 'Engorde', 'Doble propósito', 'Mixto', 'Otro']),
});
const fieldReportSchema = z.object({
  ranchId,
  description: z.string().trim().min(3).max(5000),
  imageData: z
    .string()
    .max(4_500_000)
    .refine((v) => v.startsWith('data:image/'), 'El archivo debe ser una imagen.')
    .optional(),
});
const feedingPlanSchema = z
  .object({
    ranchId,
    name: z.string().trim().min(2).max(150),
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
          dailyQuantity: z.number().positive().max(100000),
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
const planChangeSchema = z.object({
  planCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,60}$/),
  billingPeriod: z.enum(['MONTHLY', 'ANNUAL']),
  ranchId,
});
const planCountrySchema = z.enum(['Bolivia', 'Argentina', 'México', 'Mexico', 'Chile']).optional();
const profileSchema = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  phone: z.union([phoneSchema, z.literal('')]).optional(),
  country: z.enum(['Bolivia', 'Argentina', 'México', 'Chile']).optional(),
  profileImageData: z
    .string()
    .max(4_500_000)
    .refine((value) => value.startsWith('data:image/'), 'El archivo debe ser una imagen.')
    .optional(),
});
// Zod 4 no permite omit sobre esquemas refinados. Los esquemas de edición se
// declaran explícitamente para conservar la validación sin evaluarla al arrancar.
const weightUpdateSchema = z
  .object({
    ranchId,
    weight: z.number().positive().max(2000),
    date: z.string().datetime(),
    method: z.string().trim().max(100).optional(),
    observations: z.string().trim().max(1000).optional(),
  })
  .refine((input) => new Date(input.date).getTime() <= Date.now() + 5 * 60 * 1000, {
    path: ['date'],
    message: 'La fecha del pesaje no puede estar en el futuro.',
  });
const vaccinationUpdateSchema = z
  .object({
    ranchId,
    vaccineName: z.string().trim().min(2).max(150),
    applicationDate: z.string().datetime(),
    dose: z.number().positive().max(10000),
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
const treatmentUpdateSchema = z
  .object({
    ranchId,
    name: z.string().trim().min(2).max(150),
    description: z.string().trim().max(2000).optional(),
    startDate: z.string().date(),
    endDate: z.string().date().optional(),
    status: z.enum(['PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED']),
    observations: z.string().trim().max(2000).optional(),
  })
  .refine((input) => !input.endDate || input.endDate >= input.startDate, {
    path: ['endDate'],
    message: 'La fecha final debe ser igual o posterior a la inicial.',
  });
const recordSchemas = {
  animals: animalSchema.omit({ initialWeight: true }).extend({ ranchId }),
  zones: zoneSchema.extend({ ranchId }),
  ranches: ranchSchema.extend({ ranchId }),
  fieldReports: fieldReportSchema,
  vaccinations: vaccinationUpdateSchema,
  treatments: treatmentUpdateSchema,
  finances: financeSchema,
  inventory: inventorySchema,
  feeding: feedingPlanSchema,
} as const;

const userId = (request: Parameters<RequestHandler>[0]) => {
  if (!request.auth?.sub) throw new AppError(401, 'Debes iniciar sesión.');
  return Number(request.auth.sub);
};

export const ownerDashboardController = {
  createMovement: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createMovement(userId(request), movementSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  updateProfile: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.updateProfile(userId(request), profileSchema.parse(request.body)),
    )) satisfies RequestHandler,
  updateRecord: (async (request, response) => {
    const entity = z
      .enum([
        'animals',
        'zones',
        'ranches',
        'fieldReports',
        'vaccinations',
        'treatments',
        'finances',
        'inventory',
        'feeding',
      ])
      .parse(request.params.entity);
    const input = recordSchemas[entity].parse(request.body);
    jsonView(
      response,
      await roleActionsService.updateRecord(
        userId(request),
        entity,
        ranchId.parse(request.params.id),
        input,
      ),
    );
  }) satisfies RequestHandler,
  plans: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.plans(planCountrySchema.parse(request.query.country)),
    )) satisfies RequestHandler,
  data: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.data(
        userId(request),
        ranchId.optional().parse(request.query.ranchId),
        request.lockedOrganizationIds,
      ),
    )) satisfies RequestHandler,
  notifications: (async (request, response) =>
    jsonView(
      response,
      await ownerDashboardRepository.notifications(userId(request)),
    )) satisfies RequestHandler,
  markNotificationsRead: (async (request, response) => {
    await ownerDashboardRepository.markNotificationsRead(userId(request));
    jsonView(response, { message: 'Notificaciones marcadas como leídas.' });
  }) satisfies RequestHandler,
  changePlan: (async (request, response) => {
    const input = planChangeSchema.parse(request.body);
    try {
      jsonView(
        response,
        await ownerDashboardRepository.changePlan(
          userId(request),
          input.planCode,
          input.billingPeriod,
          input.ranchId,
        ),
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(409, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
  createAnimals: (async (request, response) => {
    const input = animalsSchema.parse(request.body);
    try {
      jsonView(
        response,
        await ownerDashboardRepository.createAnimals(userId(request), input.animals, input.ranchId),
        201,
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(409, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
  deleteAnimal: (async (request, response) => {
    const input = animalLifecycleSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.deleteAnimal(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  markAnimalSold: (async (request, response) => {
    const input = animalLifecycleSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.markAnimalSold(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  createZone: (async (request, response) => {
    try {
      jsonView(
        response,
        await ownerDashboardRepository.createZone(
          userId(request),
          zoneSchema.extend({ ranchId: z.number().int().positive() }).parse(request.body),
        ),
        201,
      );
    } catch (error) {
      if (error instanceof OwnerDataError) throw new AppError(409, error.message);
      throw error;
    }
  }) satisfies RequestHandler,
  inviteCollaborator: (async (request, response) => {
    jsonView(
      response,
      await collaboratorService.invite(userId(request), invitationSchema.parse(request.body)),
      201,
    );
  }) satisfies RequestHandler,
  removeCollaborator: (async (request, response) => {
    jsonView(
      response,
      await collaboratorService.remove(userId(request), ranchId.parse(request.params.id)),
    );
  }) satisfies RequestHandler,
  respondInvitation: (async (request, response) => {
    const input = invitationResponseSchema.parse(request.body);
    jsonView(
      response,
      await collaboratorService.respond(
        userId(request),
        ranchId.parse(request.params.id),
        input.accept,
      ),
    );
  }) satisfies RequestHandler,
  createWeight: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createWeight(userId(request), weightSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  updateWeight: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.updateWeight(
        userId(request),
        ranchId.parse(request.params.id),
        weightUpdateSchema.parse(request.body),
      ),
    )) satisfies RequestHandler,
  createVaccination: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createVaccination(
        userId(request),
        vaccinationSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  createTreatment: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createTreatment(
        userId(request),
        treatmentSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  completeVaccination: (async (request, response) => {
    const input = veterinaryCompletionSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.completeVaccination(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  completeTreatment: (async (request, response) => {
    const input = veterinaryCompletionSchema.parse(request.body);
    jsonView(
      response,
      await roleActionsService.completeTreatment(
        userId(request),
        ranchId.parse(request.params.id),
        input.ranchId,
      ),
    );
  }) satisfies RequestHandler,
  createFinance: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createFinance(userId(request), financeSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  createInventory: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createInventory(
        userId(request),
        inventorySchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  createRanch: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createRanch(userId(request), ranchSchema.parse(request.body)),
      201,
    )) satisfies RequestHandler,
  createFieldReport: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createFieldReport(
        userId(request),
        fieldReportSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  createFeedingPlan: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.createFeedingPlan(
        userId(request),
        feedingPlanSchema.parse(request.body),
      ),
      201,
    )) satisfies RequestHandler,
  updateFeedingPlan: (async (request, response) =>
    jsonView(
      response,
      await roleActionsService.updateFeedingPlan(
        userId(request),
        ranchId.parse(request.params.id),
        feedingPlanSchema.parse(request.body),
      ),
    )) satisfies RequestHandler,
};
