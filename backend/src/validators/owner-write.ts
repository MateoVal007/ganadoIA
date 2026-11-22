import {
  animalLifecycleSchema,
  animalsSchema,
  feedingPlanSchema,
  fieldReportSchema,
  financeSchema,
  inventorySchema,
  movementSchema,
  ranchSchema,
  ranchUpdateSchema,
  recordSchemas,
  treatmentSchema,
  vaccinationSchema,
  weightSchema,
  weightUpdateSchema,
  zoneSchema,
  ranchId,
  profileSchema,
  invitationSchema,
} from './owner-dashboard.schemas.ts';
import { friendlyIssue } from './field-error.ts';

const createSchemas = {
  animals: animalsSchema,
  zones: zoneSchema.extend({ ranchId }),
  ranches: ranchSchema,
  finances: financeSchema,
  inventory: inventorySchema,
  vaccinations: vaccinationSchema,
  weights: weightSchema,
  movements: movementSchema,
  treatments: treatmentSchema,
  'field-reports': fieldReportSchema,
  'feeding-plans': feedingPlanSchema,
};
const editSchemas = { ...recordSchemas, ranches: ranchUpdateSchema };

/** Esquema de entrada de las operaciones de campo que comparten los clientes. */
export function recordIssues(method: string, path: string, body: unknown) {
  const [, owner, resource = '', entity] = path.split('/');
  if (owner !== 'owner') return [];
  let schema;
  if (method === 'POST') {
    if (resource === 'animals' && entity) schema = animalLifecycleSchema;
    else if (resource === 'collaborators' && entity === 'invite') schema = invitationSchema;
    else if (Object.hasOwn(createSchemas, resource) && !entity)
      schema = createSchemas[resource as keyof typeof createSchemas];
  } else if (method === 'PUT') {
    if (resource === 'records' && entity && Object.hasOwn(editSchemas, entity))
      schema = editSchemas[entity as keyof typeof editSchemas];
    else if (resource === 'weights') schema = weightUpdateSchema;
    else if (resource === 'feeding-plans') schema = feedingPlanSchema;
    else if (resource === 'profile') schema = profileSchema;
  }
  const result = schema?.safeParse(body);
  return result && !result.success
    ? result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: friendlyIssue(issue),
      }))
    : [];
}
