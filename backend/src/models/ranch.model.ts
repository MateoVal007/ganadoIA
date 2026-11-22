import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { ZodError } from 'zod';
import ranchLocations from '../../../shared/ranch-locations.json' with { type: 'json' };
import type { RanchInput } from '../validators/owner-dashboard.schemas.js';
import { AppError } from '../errors/app-error.js';
import { normalizeCountry } from '../infrastructure/exchange-rates.js';
import { assertWithinLimit, planLimits } from './plan-limits.model.js';
import { dbValues } from '../utils/mysql-values.js';
import { access } from './ranch-access.model.js';

function assertRanchLocation(
  input: RanchInput,
  accountCountry: ReturnType<typeof normalizeCountry>,
  previous?: { department: string | null; city: string | null },
) {
  function invalidLocation(field: string, message: string): never {
    throw new ZodError([{ code: 'custom', path: [field], message }]);
  }
  if (input.country !== accountCountry)
    invalidLocation('country', `El rancho debe estar en el país de tu cuenta (${accountCountry}).`);

  // Las ubicaciones antiguas se pueden conservar al editar otros datos del rancho.
  if (previous?.department?.trim() === input.department && previous.city?.trim() === input.city)
    return;
  const departments: Record<string, readonly string[]> = ranchLocations[accountCountry];
  const cities = Object.hasOwn(departments, input.department)
    ? departments[input.department]
    : undefined;
  if (!cities)
    invalidLocation(
      'department',
      'Selecciona un departamento, estado o provincia del país de tu cuenta.',
    );
  if (!cities.includes(input.city))
    invalidLocation(
      'city',
      'Selecciona una ciudad o municipio del departamento, estado o provincia.',
    );
}

async function assertRanchNameAvailable(
  connection: PoolConnection,
  organizationId: number,
  name: string,
  editingId = 0,
) {
  const [duplicates] = await connection.query<RowDataPacket[]>(
    'SELECT id FROM ranches WHERE organization_id=? AND id<>? AND LOWER(name)=LOWER(?) AND deleted_at IS NULL LIMIT 1',
    [organizationId, editingId, name],
  );
  if (duplicates.length)
    throw new AppError(409, 'Ya existe un rancho con ese nombre.', 'RANCH_NAME_TAKEN');
}

export const ranchModel = {
  async updateRanch(userId: number, id: number, input: RanchInput & { ranchId: number }) {
    if (input.ranchId !== id) throw new AppError(400, 'El rancho seleccionado no coincide.');
    const permission = await access(userId, id, ['Propietario']);
    const organizationId = Number(permission.organizationId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      // La creación y la edición bloquean primero la organización para preservar nombres únicos.
      const [organizations] = await connection.query<RowDataPacket[]>(
        "SELECT country FROM organizations WHERE id=? AND owner_user_id=? AND status='ACTIVE' FOR UPDATE",
        [organizationId, userId],
      );
      const organization = organizations[0];
      if (!organization) throw new AppError(403, 'Solo el propietario puede editar ranchos.');
      const [ranches] = await connection.query<RowDataPacket[]>(
        "SELECT department, city FROM ranches WHERE id=? AND organization_id=? AND status='ACTIVE' AND deleted_at IS NULL FOR UPDATE",
        [id, organizationId],
      );
      const ranch = ranches[0];
      if (!ranch) throw new AppError(404, 'El rancho ya no está disponible.');
      const country = normalizeCountry(String(organization.country ?? ''));
      assertRanchLocation(input, country, { department: ranch.department, city: ranch.city });
      await assertRanchNameAvailable(connection, organizationId, input.name, id);
      await connection.execute(
        `UPDATE ranches SET name=?,country=?,department=?,city=?,surface_hectares=?,production_type=?
         WHERE id=? AND organization_id=?`,
        dbValues(
          input.name,
          country,
          input.department,
          input.city,
          input.surface,
          input.productionType,
          id,
          organizationId,
        ),
      );
      await connection.commit();
      return { message: 'Registro actualizado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async createRanch(userId: number, input: RanchInput) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [organizations] = await connection.query<RowDataPacket[]>(
        "SELECT id, country FROM organizations WHERE owner_user_id=? AND status='ACTIVE' LIMIT 1 FOR UPDATE",
        [userId],
      );
      const organization = organizations[0];
      if (!organization) throw new AppError(403, 'Solo el propietario puede crear ranchos.');
      const organizationId = Number(organization.id);
      const accountCountry = normalizeCountry(String(organization.country ?? ''));
      assertRanchLocation(input, accountCountry);
      const [counts] = await connection.query<RowDataPacket[]>(
        "SELECT COUNT(*) ranchCount FROM ranches WHERE organization_id=? AND status='ACTIVE' AND deleted_at IS NULL",
        [organizationId],
      );
      assertWithinLimit(
        await planLimits(organizationId, connection),
        'RANCHES',
        Number(counts[0]?.ranchCount ?? 0),
      );
      await assertRanchNameAvailable(connection, organizationId, input.name);
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO ranches (organization_id,name,country,department,city,surface_hectares,production_type,status)
         VALUES (?,?,?,?,?,?,?,'ACTIVE')`,
        [
          organization.id,
          input.name,
          accountCountry,
          input.department,
          input.city,
          input.surface ?? null,
          input.productionType,
        ],
      );
      await connection.execute(
        `INSERT IGNORE INTO user_ranches (organization_user_id,ranch_id)
         SELECT ou.id,? FROM organization_users ou
         WHERE ou.organization_id=? AND ou.status='ACTIVE'`,
        [result.insertId, organization.id],
      );
      await connection.commit();
      return { id: result.insertId, message: 'Rancho registrado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};
