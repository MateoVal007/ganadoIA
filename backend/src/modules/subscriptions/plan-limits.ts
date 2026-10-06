import type { RowDataPacket } from 'mysql2';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { databasePool } from '../../config/database.js';
import { AppError } from '../../middleware/error-handler.js';
import { VALID_SUBSCRIPTION_SQL } from './billing.repository.js';

export type LimitCode = 'RANCHES' | 'ANIMALS' | 'MEMBERS' | 'AI_QUERIES';
type Db = Pool | PoolConnection;

const labels: Record<LimitCode, [string, string]> = {
  RANCHES: ['rancho', 'ranchos'],
  ANIMALS: ['animal activo', 'animales activos'],
  MEMBERS: ['colaborador', 'colaboradores'],
  AI_QUERIES: ['consulta IA al mes', 'consultas IA al mes'],
};

export interface PlanLimits {
  plan: string | null;
  /** -1 = sin límite. Un límite que el plan no define cuenta como 0. */
  limit: (code: LimitCode) => number;
}

function fromRows(plan: string | null, rows: RowDataPacket[]): PlanLimits {
  const values = new Map(rows.map((row) => [String(row.code), Number(row.value)]));
  return { plan, limit: (code) => values.get(code) ?? 0 };
}

/** Límites del plan vigente de la organización (el pagado tiene prioridad sobre la prueba). */
export async function planLimits(
  organizationId: number,
  db: Db = databasePool,
): Promise<PlanLimits> {
  const [plans] = await db.query<RowDataPacket[]>(
    `SELECT s.plan_id planId,p.name FROM subscriptions s JOIN plans p ON p.id=s.plan_id
     WHERE s.organization_id=? AND ${VALID_SUBSCRIPTION_SQL}
     ORDER BY FIELD(s.status,'ACTIVE','TRIAL'),s.id DESC LIMIT 1`,
    [organizationId],
  );
  if (!plans[0]) return fromRows(null, []);
  return planLimitsById(Number(plans[0].planId), String(plans[0].name), db);
}

/** Límites de un plan concreto (por ejemplo, el que se elige al configurar la cuenta). */
export async function planLimitsById(planId: number, name: string, db: Db = databasePool) {
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT limit_code code,limit_value value FROM plan_limits WHERE plan_id=?',
    [planId],
  );
  return fromRows(name, rows);
}

/**
 * Corta la operación si con lo que se agrega se supera el límite del plan. Así ningún camino
 * (registro individual, carga masiva, configuración inicial, invitaciones) puede pasarse.
 */
export function assertWithinLimit(limits: PlanLimits, code: LimitCode, used: number, adding = 1) {
  if (!limits.plan)
    throw new AppError(
      403,
      'Tu organización no tiene un plan vigente. Paga tu plan para continuar.',
    );
  const max = limits.limit(code);
  if (max < 0 || used + adding <= max) return;
  const [one, many] = labels[code];
  const left = Math.max(0, max - used);
  throw new AppError(
    409,
    `Tu plan ${limits.plan} permite hasta ${max} ${max === 1 ? one : many}` +
      (used ? ` y ya tienes ${used}` : '') +
      (adding > 1 && left > 0 ? `: solo puedes agregar ${left} más` : '') +
      '. Cambia a un plan con más capacidad para continuar.',
  );
}

export async function activeAnimals(organizationId: number, db: Db = databasePool) {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) total FROM animals
     WHERE organization_id=? AND animal_status='ACTIVE' AND deleted_at IS NULL`,
    [organizationId],
  );
  return Number(rows[0]?.total ?? 0);
}
