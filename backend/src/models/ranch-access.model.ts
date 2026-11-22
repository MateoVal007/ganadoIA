import type { RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { normalizeCountry } from '../infrastructure/exchange-rates.js';

export type RoleName = 'Propietario' | 'Co-Propietario' | 'Veterinario' | 'Colaborador' | 'Socio';

/**
 * País de la cuenta: se fija al crearla. Los ranchos solo se registran en ese país y las finanzas
 * se llevan en su moneda local.
 */
export async function organizationCountry(organizationId: number) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    'SELECT country FROM organizations WHERE id=? LIMIT 1',
    [organizationId],
  );
  return normalizeCountry(String(rows[0]?.country ?? ''));
}
export async function access(userId: number, ranchId: number, roles: RoleName[]) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    `SELECT o.id organizationId,r.id ranchId,
      CASE WHEN o.owner_user_id=? THEN 'Propietario' ELSE ro.name END role
     FROM ranches r JOIN organizations o ON o.id=r.organization_id
     LEFT JOIN organization_users ou ON ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
     LEFT JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=r.id
     LEFT JOIN user_roles ur ON ur.organization_user_id=ou.id
     LEFT JOIN roles ro ON ro.id=ur.role_id
     WHERE r.id=? AND r.status='ACTIVE' AND r.deleted_at IS NULL AND o.status='ACTIVE' AND (o.owner_user_id=? OR ux.ranch_id IS NOT NULL)
     LIMIT 1`,
    [userId, userId, ranchId, userId],
  );
  const context = rows[0];
  if (!context) throw new AppError(403, 'No tienes acceso a este rancho.');
  if (!roles.includes(String(context.role) as RoleName))
    throw new AppError(403, 'Tu rol no permite realizar esta operación.');
  return context;
}
