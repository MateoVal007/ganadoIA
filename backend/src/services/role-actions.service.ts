import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { ZodError } from 'zod';
import ranchLocations from '../../../shared/ranch-locations.json' with { type: 'json' };
import type { RanchInput } from '../validators/owner-dashboard.schemas.js';
import { AppError } from '../middleware/error-handler.js';
import { feedingConsumptionService } from './feeding-consumption.service.js';
import { currencyForCountry, normalizeCountry } from './currency.service.js';
import { assertWithinLimit, planLimits } from '../models/plan-limits.model.js';
import { withUniquePhone } from './phone-validation.service.js';
import { assertZoneAvailable, assertWeighingDate } from './animal-validation.service.js';

type RoleName = 'Propietario' | 'Co-Propietario' | 'Veterinario' | 'Colaborador' | 'Socio';

function mysqlDateTime(value: string) {
  return new Date(value).toISOString().slice(0, 19).replace('T', ' ');
}
const dbValues = (...items: Array<string | number | null | undefined>) =>
  items.map((item) => item ?? null);

async function notifyManagers(
  organizationId: number,
  actorId: number,
  title: string,
  body: string,
  referenceType: string,
  referenceId: number,
) {
  try {
    await databasePool.execute(
      `INSERT INTO notifications (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
     SELECT recipients.userId,?,?,?,?,?,? FROM (
       SELECT o.owner_user_id userId FROM organizations o WHERE o.id=?
       UNION
       SELECT ou.user_id FROM organization_users ou JOIN user_roles ur ON ur.organization_user_id=ou.id
       JOIN roles ro ON ro.id=ur.role_id AND ro.name='Co-Propietario'
       WHERE ou.organization_id=? AND ou.status='ACTIVE'
     ) recipients WHERE recipients.userId<>?`,
      [
        organizationId,
        title,
        body,
        'RANCH_ACTIVITY',
        referenceType,
        referenceId,
        organizationId,
        organizationId,
        actorId,
      ],
    );
  } catch (error) {
    console.error('No se pudo crear la notificación del registro guardado:', error);
  }
}

/**
 * País de la cuenta: se fija al crearla. Los ranchos solo se registran en ese país y las finanzas
 * se llevan en su moneda local.
 */
async function organizationCountry(organizationId: number) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    'SELECT country FROM organizations WHERE id=? LIMIT 1',
    [organizationId],
  );
  return normalizeCountry(String(rows[0]?.country ?? ''));
}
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

async function access(userId: number, ranchId: number, roles: RoleName[]) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    `SELECT o.id organizationId,r.id ranchId,
      CASE WHEN o.owner_user_id=? THEN 'Propietario' ELSE ro.name END role
     FROM ranches r JOIN organizations o ON o.id=r.organization_id
     LEFT JOIN organization_users ou ON ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
     LEFT JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=r.id
     LEFT JOIN user_roles ur ON ur.organization_user_id=ou.id
     LEFT JOIN roles ro ON ro.id=ur.role_id
     WHERE r.id=? AND r.status='ACTIVE' AND (o.owner_user_id=? OR ux.ranch_id IS NOT NULL)
     LIMIT 1`,
    [userId, userId, ranchId, userId],
  );
  const context = rows[0];
  if (!context) throw new AppError(403, 'No tienes acceso a este rancho.');
  if (!roles.includes(String(context.role) as RoleName))
    throw new AppError(403, 'Tu rol no permite realizar esta operación.');
  return context;
}

export const roleActionsService = {
  async createMovement(
    userId: number,
    input: {
      ranchId: number;
      animalId: number;
      originZoneId: number | null;
      destinationZoneId: number;
      date: string;
      reason: string;
    },
  ) {
    await access(userId, input.ranchId, ['Colaborador']);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [animals] = await connection.query<RowDataPacket[]>(
        `SELECT id,current_zone_id,DATE_FORMAT(birth_date,'%Y-%m-%d') birthDate
         FROM animals WHERE id=? AND ranch_id=? AND deleted_at IS NULL
         AND animal_status='ACTIVE' FOR UPDATE`,
        [input.animalId, input.ranchId],
      );
      const animal = animals[0];
      if (!animal) throw new AppError(404, 'El animal no está activo o no pertenece al rancho.');
      const origin = animal.current_zone_id == null ? null : Number(animal.current_zone_id);
      if (origin !== input.originZoneId)
        throw new AppError(
          409,
          'La ubicación del animal cambió. Actualiza los datos antes de moverlo.',
        );
      if (origin === input.destinationZoneId)
        throw new AppError(400, 'El destino debe ser diferente de la zona de origen.');
      // Bloquear ambas zonas en el mismo orden evita traslados cruzados en conflicto.
      await connection.query<RowDataPacket[]>(
        'SELECT id FROM zones WHERE ranch_id=? AND id IN (?,?) ORDER BY id FOR UPDATE',
        [input.ranchId, origin, input.destinationZoneId],
      );
      const movementDate = mysqlDateTime(input.date);
      if (animal.birthDate && movementDate.slice(0, 10) < String(animal.birthDate))
        throw new AppError(400, 'El movimiento no puede ser anterior al nacimiento del animal.');
      const [history] = await connection.query<RowDataPacket[]>(
        "SELECT DATE_FORMAT(MAX(movement_date),'%Y-%m-%d %H:%i:%s') latest FROM animal_movements WHERE animal_id=?",
        [input.animalId],
      );
      if (history[0]?.latest && movementDate.slice(0, 16) < String(history[0].latest).slice(0, 16))
        throw new AppError(400, 'El movimiento no puede ser anterior al último registrado.');
      await assertZoneAvailable(input.ranchId, input.destinationZoneId, input.animalId, connection);
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO animal_movements
         (animal_id,origin_ranch_id,origin_zone_id,destination_ranch_id,destination_zone_id,
          movement_type,movement_date,reason,registered_by,sync_status)
         VALUES (?,?,?,?,?,'ZONE_CHANGE',?,?,?,'SYNCED')`,
        [
          input.animalId,
          input.ranchId,
          origin,
          input.ranchId,
          input.destinationZoneId,
          movementDate,
          input.reason,
          userId,
        ],
      );
      await connection.execute(
        'UPDATE animals SET current_zone_id=?,updated_at=NOW() WHERE id=? AND ranch_id=?',
        [input.destinationZoneId, input.animalId, input.ranchId],
      );
      await connection.commit();
      return { id: result.insertId, message: 'Movimiento registrado y ubicación actualizada.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async updateProfile(
    userId: number,
    input: {
      firstName: string;
      lastName: string;
      phone?: string;
      country?: string;
      profileImageData?: string;
    },
  ) {
    return withUniquePhone(input.phone, userId, async (connection, phone) => {
      const [result] = await connection.execute<ResultSetHeader>(
        "UPDATE users SET first_name=?,last_name=?,phone=?,country=?,profile_image_data=COALESCE(?,profile_image_data),updated_at=NOW() WHERE id=? AND status='ACTIVE'",
        [
          input.firstName,
          input.lastName,
          phone,
          input.country ?? null,
          input.profileImageData ?? null,
          userId,
        ],
      );
      if (!result.affectedRows) throw new AppError(404, 'No se encontró el perfil activo.');
      return { message: 'Perfil actualizado correctamente.', profile: { ...input, phone } };
    });
  },
  async deleteAnimal(userId: number, animalId: number, ranchId: number) {
    await access(userId, ranchId, ['Propietario', 'Co-Propietario']);
    const [result] = await databasePool.execute<ResultSetHeader>(
      `UPDATE animals SET animal_status='INACTIVE',deleted_at=NOW(),current_zone_id=NULL
       WHERE id=? AND ranch_id=? AND deleted_at IS NULL AND animal_status='ACTIVE'`,
      [animalId, ranchId],
    );
    if (!result.affectedRows) throw new AppError(404, 'El animal ya no está activo o no existe.');
    return { message: 'Registro de animal eliminado correctamente.' };
  },
  async markAnimalSold(userId: number, animalId: number, ranchId: number) {
    const permission = await access(userId, ranchId, ['Propietario', 'Co-Propietario']);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [animals] = await connection.query<RowDataPacket[]>(
        `SELECT a.organization_id organizationId,a.code,a.estimated_value estimatedValue,r.country
         FROM animals a JOIN ranches r ON r.id=a.ranch_id
         WHERE a.id=? AND a.ranch_id=? AND a.deleted_at IS NULL AND a.animal_status='ACTIVE'
         LIMIT 1 FOR UPDATE`,
        [animalId, ranchId],
      );
      const animal = animals[0];
      if (!animal) throw new AppError(404, 'El animal ya no está activo o no existe.');
      const currencyByCountry: Record<string, string> = {
        bolivia: 'BOB',
        argentina: 'ARS',
        mexico: 'MXN',
        méxico: 'MXN',
        chile: 'CLP',
      };
      const currency = currencyByCountry[String(animal.country).trim().toLowerCase()] ?? 'USD';
      const amount = Number(animal.estimatedValue ?? 0);
      await connection.execute(
        "UPDATE animals SET animal_status='SOLD',current_zone_id=NULL,updated_at=NOW() WHERE id=? AND ranch_id=?",
        [animalId, ranchId],
      );
      await connection.execute(
        `INSERT INTO financial_categories (organization_id,name,category_type,is_active)
         VALUES (?,'Venta de ganado','INCOME',1) ON DUPLICATE KEY UPDATE is_active=1`,
        [animal.organizationId],
      );
      const [categories] = await connection.query<RowDataPacket[]>(
        `SELECT id FROM financial_categories
         WHERE organization_id=? AND name='Venta de ganado' AND category_type='INCOME' LIMIT 1`,
        [animal.organizationId],
      );
      await connection.execute(
        `INSERT INTO financial_transactions
         (organization_id,ranch_id,category_id,transaction_type,amount,currency,transaction_date,description,registered_by,sync_status)
         VALUES (?,?,?,'INCOME',?,?,NOW(),?,?,'SYNCED')`,
        [
          animal.organizationId,
          ranchId,
          categories[0]?.id,
          amount,
          currency,
          `Ingreso por venta del animal ${String(animal.code)}.`,
          userId,
        ],
      );
      await connection.commit();
      await notifyManagers(
        Number(permission.organizationId),
        userId,
        'Animal marcado como vendido',
        `El animal ${String(animal.code)} fue vendido y retirado del ganado activo.`,
        'ANIMAL',
        animalId,
      );
      return {
        message: `Animal marcado como vendido. Se registró ${amount.toFixed(2)} ${currency} como ingreso.`,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async updateRecord(userId: number, entity: string, id: number, raw: unknown) {
    const input = raw as Record<string, string | number | null>;
    const ranchId = Number(input.ranchId);
    const roles: Record<string, RoleName[]> = {
      animals: ['Propietario', 'Co-Propietario', 'Colaborador'],
      zones: ['Propietario', 'Co-Propietario'],
      fieldReports: ['Colaborador'],
      vaccinations: ['Veterinario'],
      treatments: ['Veterinario'],
      finances: ['Propietario', 'Co-Propietario'],
      inventory: ['Colaborador'],
      feeding: ['Colaborador'],
    };
    const permission = await access(userId, ranchId, roles[entity]!);
    let result: ResultSetHeader;
    if (entity === 'animals') {
      const [animals] = await databasePool.query<RowDataPacket[]>(
        "SELECT id,current_zone_id FROM animals WHERE id=? AND ranch_id=? AND animal_status='ACTIVE' AND deleted_at IS NULL",
        [id, ranchId],
      );
      if (!animals[0])
        throw new AppError(404, 'El animal no está activo o no pertenece al rancho.');
      if (input.zoneId != null && Number(input.zoneId) !== Number(animals[0].current_zone_id))
        throw new AppError(400, 'La ubicación solo se cambia desde Movimiento de vacas.');
      const [duplicates] = await databasePool.query<RowDataPacket[]>(
        'SELECT id FROM animals WHERE organization_id=? AND id<>? AND deleted_at IS NULL AND ear_tag=?',
        [permission.organizationId, id, input.earTag],
      );
      if (duplicates.length)
        throw new AppError(409, 'La caravana ya está registrada.');
      await databasePool.execute(
        'INSERT IGNORE INTO breeds (name,is_active) VALUES (?,1)',
        dbValues(input.breed),
      );
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE animals a JOIN breeds b ON b.name=? SET a.ear_tag=?,a.sex=?,a.breed_id=b.id,a.birth_date=?,a.estimated_value=? WHERE a.id=? AND a.ranch_id=? AND a.deleted_at IS NULL AND a.animal_status='ACTIVE' AND (a.created_by=? OR ? IN ('Propietario','Co-Propietario'))`,
        dbValues(
          input.breed,
          input.earTag,
          input.sex,
          input.birthDate,
          input.estimatedValue,
          id,
          ranchId,
          userId,
          String(permission.role),
        ),
      );
      result = updated;
    } else if (entity === 'zones') {
      await databasePool.query('SELECT id FROM zones WHERE id=? AND ranch_id=? FOR UPDATE', [
        id,
        ranchId,
      ]);
      const [occupied] = await databasePool.query<RowDataPacket[]>(
        "SELECT COUNT(*) occupancy FROM animals WHERE current_zone_id=? AND deleted_at IS NULL AND animal_status='ACTIVE'",
        [id],
      );
      if (input.capacity != null && Number(input.capacity) < Number(occupied[0]?.occupancy))
        throw new AppError(
          409,
          'La capacidad no puede ser menor a los animales que ya ocupan la zona.',
        );
      const [duplicates] = await databasePool.query<RowDataPacket[]>(
        "SELECT id FROM zones WHERE ranch_id=? AND id<>? AND LOWER(name)=LOWER(?) AND status='ACTIVE'",
        [ranchId, id, input.name],
      );
      if (duplicates.length) throw new AppError(409, 'Ya existe una zona o corral con ese nombre.');
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE zones SET name=?,zone_type=?,capacity=?,description=? WHERE id=? AND ranch_id=? AND (created_by=? OR ? IN ('Propietario','Co-Propietario'))`,
        dbValues(
          input.name,
          input.zoneType,
          input.capacity,
          input.description,
          id,
          ranchId,
          userId,
          String(permission.role),
        ),
      );
      result = updated;
    } else if (entity === 'fieldReports') {
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE field_reports SET description=?,image_data=COALESCE(?,image_data) WHERE id=? AND ranch_id=? AND submitted_by=?`,
        dbValues(input.description, input.imageData, id, ranchId, userId),
      );
      result = updated;
    } else if (entity === 'vaccinations') {
      await databasePool.execute(
        `INSERT INTO vaccines (organization_id,name,recommended_dose,dose_unit,application_route,is_active)
        SELECT r.organization_id,?,?, 'mL',?,1 FROM ranches r WHERE r.id=? ON DUPLICATE KEY UPDATE is_active=1`,
        dbValues(input.vaccineName, input.dose, input.route, ranchId),
      );
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE vaccinations va JOIN animals a ON a.id=va.animal_id JOIN vaccines v ON v.organization_id=a.organization_id AND v.name=?
        SET va.vaccine_id=v.id,va.application_date=?,va.dose=?,va.dose_unit='mL',va.next_dose_date=?,va.application_route=?,va.observations=?
        WHERE va.id=? AND a.ranch_id=? AND va.veterinarian_id=? AND va.completion_status='PENDING'
          AND (va.next_dose_date IS NULL OR va.next_dose_date>CURRENT_DATE)`,
        dbValues(
          input.vaccineName,
          mysqlDateTime(String(input.applicationDate)),
          input.dose,
          input.nextDoseDate,
          input.route,
          input.observations,
          id,
          ranchId,
          userId,
        ),
      );
      result = updated;
    } else if (entity === 'treatments') {
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE treatments t JOIN animals a ON a.id=t.animal_id
         SET t.name=?,t.description=?,t.start_date=?,t.expected_end_date=?,t.treatment_status=?,t.observations=?
         WHERE t.id=? AND a.ranch_id=? AND t.veterinarian_id=?
           AND t.treatment_status NOT IN ('COMPLETED','CANCELLED')
           AND (t.expected_end_date IS NULL OR t.expected_end_date>CURRENT_DATE)`,
        dbValues(
          input.name,
          input.description,
          input.startDate,
          input.endDate,
          input.status,
          input.observations,
          id,
          ranchId,
          userId,
        ),
      );
      result = updated;
    } else if (entity === 'finances') {
      const context = await access(userId, ranchId, ['Propietario', 'Co-Propietario']);
      // Las finanzas siempre se registran en la moneda local de la cuenta.
      input.currency = currencyForCountry(
        await organizationCountry(Number(context.organizationId)),
      );
      await databasePool.execute(
        `INSERT INTO financial_categories (organization_id,name,category_type,is_active) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE is_active=1`,
        dbValues(Number(context.organizationId), input.category, input.type),
      );
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE financial_transactions ft JOIN financial_categories fc ON fc.organization_id=ft.organization_id AND fc.name=? AND fc.category_type=? SET ft.category_id=fc.id,ft.transaction_type=?,ft.amount=?,ft.currency=?,ft.transaction_date=?,ft.description=? WHERE ft.id=? AND ft.ranch_id=? AND ft.registered_by=?`,
        dbValues(
          input.category,
          input.type,
          input.type,
          input.amount,
          input.currency,
          mysqlDateTime(String(input.date)),
          input.description,
          id,
          ranchId,
          userId,
        ),
      );
      result = updated;
    } else if (entity === 'inventory') {
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE inventory_items i SET i.item_code=?,i.name=?,i.category=?,i.custom_category=?,i.unit=?,i.minimum_stock=?,i.unit_cost=?,i.description=? WHERE i.id=? AND i.created_by=? AND EXISTS (SELECT 1 FROM warehouses w JOIN inventory_batches b ON b.warehouse_id=w.id WHERE b.inventory_item_id=i.id AND w.ranch_id=?)`,
        dbValues(
          input.code,
          input.name,
          input.category,
          input.customCategory,
          input.unit,
          input.minimumStock,
          input.unitCost,
          input.description,
          id,
          userId,
          ranchId,
        ),
      );
      result = updated;
      if (result.affectedRows) {
        const [batches] = await databasePool.query<RowDataPacket[]>(
          `SELECT b.id FROM inventory_batches b JOIN warehouses w ON w.id=b.warehouse_id WHERE b.inventory_item_id=? AND w.ranch_id=? ORDER BY b.id DESC LIMIT 1`,
          dbValues(id, ranchId),
        );
        if (batches[0])
          await databasePool.execute(
            'UPDATE inventory_batches SET quantity=? WHERE id=?',
            dbValues(input.quantity, Number(batches[0].id)),
          );
      }
    } else {
      const [updated] = await databasePool.execute<ResultSetHeader>(
        `UPDATE feeding_plans fp JOIN feeding_assignments fa ON fa.feeding_plan_id=fp.id SET fp.name=?,fp.objective=?,fp.start_date=?,fp.end_date=?,fp.description=?,fa.start_date=IF(fa.zone_id IS NULL,COALESCE(?,fa.start_date),fa.start_date),fa.end_date=? WHERE fp.id=? AND fp.created_by=? AND fa.ranch_id=?`,
        dbValues(
          input.name,
          input.objective,
          input.startDate,
          input.endDate,
          input.description,
          input.startDate,
          input.endDate,
          id,
          userId,
          ranchId,
        ),
      );
      result = updated;
    }
    if (!result.affectedRows)
      throw new AppError(403, 'Solo puedes editar registros creados por tu cuenta.');
    return { message: 'Registro actualizado correctamente.' };
  },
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
  async createWeight(
    userId: number,
    input: {
      ranchId: number;
      animalId: number;
      weight: number;
      date: string;
      method?: string;
      observations?: string;
    },
  ) {
    await access(userId, input.ranchId, ['Veterinario']);
    await assertWeighingDate(input.ranchId, input.animalId, input.date);
    const [result] = await databasePool.execute<ResultSetHeader>(
      `INSERT INTO animal_weights (animal_id,weight_kg,weighing_date,method,observations,registered_by,sync_status) VALUES (?,?,?,?,?,?,'SYNCED')`,
      [
        input.animalId,
        input.weight,
        mysqlDateTime(input.date),
        input.method ?? null,
        input.observations ?? null,
        userId,
      ],
    );
    return { id: result.insertId, message: 'Pesaje registrado correctamente.' };
  },
  async updateWeight(
    userId: number,
    id: number,
    input: {
      ranchId: number;
      weight: number;
      date: string;
      method?: string;
      observations?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Veterinario']);
    const [weightRows] = await databasePool.query<RowDataPacket[]>(
      `SELECT aw.animal_id animalId
       FROM animal_weights aw JOIN animals a ON a.id=aw.animal_id
       WHERE aw.id=? AND a.ranch_id=? AND a.deleted_at IS NULL LIMIT 1`,
      [id, input.ranchId],
    );
    const previousWeight = weightRows[0];
    if (!previousWeight) throw new AppError(404, 'Pesaje no encontrado.');
    await assertWeighingDate(input.ranchId, Number(previousWeight.animalId), input.date);
    const [result] = await databasePool.execute<ResultSetHeader>(
      `INSERT INTO animal_weights
       (animal_id,weight_kg,weighing_date,method,observations,registered_by,sync_status)
       VALUES (?,?,?,?,?,?,'SYNCED')`,
      [
        Number(previousWeight.animalId),
        input.weight,
        mysqlDateTime(input.date),
        input.method ?? null,
        input.observations ?? null,
        userId,
      ],
    );
    await notifyManagers(
      Number(context.organizationId),
      userId,
      'Nuevo pesaje registrado',
      `El veterinario registró un nuevo pesaje de ${input.weight} kg y conservó el historial anterior.`,
      'ANIMAL_WEIGHT',
      result.insertId,
    );
    return {
      id: result.insertId,
      message: 'Nuevo pesaje registrado; el historial anterior se conservó.',
    };
  },
  async createVaccination(
    userId: number,
    input: {
      ranchId: number;
      animalId: number;
      vaccineName: string;
      applicationDate: string;
      dose: number;
      nextDoseDate?: string;
      route?: string;
      observations?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Veterinario']);
    const [animal] = await databasePool.query<RowDataPacket[]>(
      "SELECT id FROM animals WHERE id=? AND ranch_id=? AND deleted_at IS NULL AND animal_status='ACTIVE' LIMIT 1",
      [input.animalId, input.ranchId],
    );
    if (!animal[0]) throw new AppError(400, 'El animal no pertenece al rancho seleccionado.');
    await databasePool.execute(
      `INSERT INTO vaccines (organization_id,name,recommended_dose,dose_unit,application_route,is_active) VALUES (?,?,?,?,?,1) ON DUPLICATE KEY UPDATE is_active=1`,
      [context.organizationId, input.vaccineName, input.dose, 'mL', input.route ?? null],
    );
    const [vaccines] = await databasePool.query<RowDataPacket[]>(
      'SELECT id FROM vaccines WHERE organization_id=? AND name=? LIMIT 1',
      [context.organizationId, input.vaccineName],
    );
    const [result] = await databasePool.execute<ResultSetHeader>(
      `INSERT INTO vaccinations (animal_id,vaccine_id,application_date,dose,dose_unit,next_dose_date,application_route,veterinarian_id,observations,sync_status) VALUES (?,?,?,?,?,?,?,?,?,'SYNCED')`,
      [
        input.animalId,
        vaccines[0]?.id,
        mysqlDateTime(input.applicationDate),
        input.dose,
        'mL',
        input.nextDoseDate ?? null,
        input.route ?? null,
        userId,
        input.observations ?? null,
      ],
    );
    await notifyManagers(
      Number(context.organizationId),
      userId,
      'Nueva vacunación registrada',
      `El veterinario registró ${input.vaccineName} para un animal del rancho.`,
      'VACCINATION',
      result.insertId,
    );
    return { id: result.insertId, message: 'Vacunación registrada correctamente.' };
  },
  async completeVaccination(userId: number, vaccinationId: number, ranchId: number) {
    const context = await access(userId, ranchId, ['Veterinario']);
    const [result] = await databasePool.execute<ResultSetHeader>(
      `UPDATE vaccinations va JOIN animals a ON a.id=va.animal_id
       SET va.completion_status='COMPLETED',va.completed_at=NOW()
       WHERE va.id=? AND a.ranch_id=? AND va.veterinarian_id=?
         AND va.completion_status='PENDING'
         AND va.next_dose_date IS NOT NULL AND va.next_dose_date<=CURRENT_DATE`,
      [vaccinationId, ranchId, userId],
    );
    if (!result.affectedRows)
      throw new AppError(
        409,
        'La vacunación solo puede completarse desde la fecha de la próxima dosis.',
      );
    await notifyManagers(
      Number(context.organizationId),
      userId,
      'Vacunación completada',
      'El veterinario marcó una dosis de vacunación como completada.',
      'VACCINATION',
      vaccinationId,
    );
    return { message: 'Vacunación marcada como completada.' };
  },
  async createTreatment(
    userId: number,
    input: {
      ranchId: number;
      animalId: number;
      treatmentNames: string[];
      description?: string;
      startDate: string;
      endDate?: string;
      status: string;
      observations?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Veterinario']);
    const connection = await databasePool.getConnection();
    const ids: number[] = [];
    try {
      await connection.beginTransaction();
      const [animals] = await connection.query<RowDataPacket[]>(
        "SELECT id FROM animals WHERE id=? AND ranch_id=? AND deleted_at IS NULL AND animal_status='ACTIVE' LIMIT 1",
        [input.animalId, input.ranchId],
      );
      if (!animals[0]) throw new AppError(400, 'El animal no pertenece al rancho seleccionado.');
      for (const treatmentName of input.treatmentNames) {
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO treatments (animal_id,name,description,start_date,expected_end_date,treatment_status,veterinarian_id,observations) VALUES (?,?,?,?,?,?,?,?)`,
          [
            input.animalId,
            treatmentName,
            input.description ?? null,
            input.startDate,
            input.endDate ?? null,
            input.status,
            userId,
            input.observations ?? null,
          ],
        );
        ids.push(result.insertId);
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    await notifyManagers(
      Number(context.organizationId),
      userId,
      'Nuevo tratamiento registrado',
      `El veterinario registró ${input.treatmentNames.length} tratamiento(s): ${input.treatmentNames.join(', ')}.`,
      'TREATMENT',
      ids[0]!,
    );
    return { ids, message: `${ids.length} tratamiento(s) registrado(s) correctamente.` };
  },
  async completeTreatment(userId: number, treatmentId: number, ranchId: number) {
    const context = await access(userId, ranchId, ['Veterinario']);
    const [result] = await databasePool.execute<ResultSetHeader>(
      `UPDATE treatments t JOIN animals a ON a.id=t.animal_id
       SET t.treatment_status='COMPLETED',t.actual_end_date=CURRENT_DATE
       WHERE t.id=? AND a.ranch_id=? AND t.veterinarian_id=?
         AND t.treatment_status NOT IN ('COMPLETED','CANCELLED')`,
      [treatmentId, ranchId, userId],
    );
    if (!result.affectedRows)
      throw new AppError(
        409,
        'El tratamiento ya finalizó o no puede ser modificado por este usuario.',
      );
    await notifyManagers(
      Number(context.organizationId),
      userId,
      'Tratamiento completado',
      'El veterinario marcó un tratamiento como completado.',
      'TREATMENT',
      treatmentId,
    );
    return { message: 'Tratamiento marcado como completado.' };
  },
  async createFinance(
    userId: number,
    input: {
      ranchId: number;
      type: 'INCOME' | 'EXPENSE';
      category: string;
      amount: number;
      currency: string;
      date: string;
      description?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Propietario', 'Co-Propietario']);
    const currency = currencyForCountry(await organizationCountry(Number(context.organizationId)));
    await databasePool.execute(
      `INSERT INTO financial_categories (organization_id,name,category_type,is_active) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE is_active=1`,
      [context.organizationId, input.category, input.type],
    );
    const [categories] = await databasePool.query<RowDataPacket[]>(
      'SELECT id FROM financial_categories WHERE organization_id=? AND name=? AND category_type=? LIMIT 1',
      [context.organizationId, input.category, input.type],
    );
    const [result] = await databasePool.execute<ResultSetHeader>(
      `INSERT INTO financial_transactions (organization_id,ranch_id,category_id,transaction_type,amount,currency,transaction_date,description,registered_by,sync_status) VALUES (?,?,?,?,?,?,?,?,?,'SYNCED')`,
      [
        context.organizationId,
        input.ranchId,
        categories[0]?.id,
        input.type,
        input.amount,
        currency,
        mysqlDateTime(input.date),
        input.description ?? null,
        userId,
      ],
    );
    return { id: result.insertId, message: 'Movimiento financiero registrado correctamente.' };
  },
  async createInventory(
    userId: number,
    input: {
      ranchId: number;
      code: string;
      name: string;
      category: string;
      customCategory?: string;
      unit: string;
      quantity: number;
      minimumStock?: number;
      unitCost?: number;
      description?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [item] = await connection.execute<ResultSetHeader>(
        `INSERT INTO inventory_items (organization_id,item_code,name,category,custom_category,unit,minimum_stock,unit_cost,description,created_by,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,1)`,
        [
          context.organizationId,
          input.code,
          input.name,
          input.category,
          input.customCategory ?? null,
          input.unit,
          input.minimumStock ?? null,
          input.unitCost ?? null,
          input.description ?? null,
          userId,
        ],
      );
      const [warehouses] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM warehouses WHERE ranch_id=? AND is_active=1 LIMIT 1',
        [input.ranchId],
      );
      let warehouseId = warehouses[0]?.id;
      if (!warehouseId) {
        const [warehouse] = await connection.execute<ResultSetHeader>(
          `INSERT INTO warehouses (ranch_id,name,is_active) VALUES (?,?,1)`,
          [input.ranchId, 'Almacén principal'],
        );
        warehouseId = warehouse.insertId;
      }
      await connection.execute(
        `INSERT INTO inventory_batches (warehouse_id,inventory_item_id,quantity,unit_cost,received_at) VALUES (?,?,?,?,NOW())`,
        [warehouseId, item.insertId, input.quantity, input.unitCost ?? null],
      );
      await connection.commit();
      return { id: item.insertId, message: 'Producto registrado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async createFieldReport(
    userId: number,
    input: { ranchId: number; description: string; imageData?: string },
  ) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    const [result] = await databasePool.execute<ResultSetHeader>(
      'INSERT INTO field_reports (organization_id,ranch_id,submitted_by,description,image_data) VALUES (?,?,?,?,?)',
      [context.organizationId, input.ranchId, userId, input.description, input.imageData ?? null],
    );
    return { id: result.insertId, message: 'Reporte de campo enviado correctamente.' };
  },
  async createFeedingPlan(userId: number, input: FeedingPlanInput) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    await feedingConsumptionService.processDue(input.ranchId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const zoneIds = await validFeedingZones(connection, input);
      const items = await validFeedingItems(connection, Number(context.organizationId), input);
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO feeding_plans (organization_id,name,description,objective,start_date,end_date,status,created_by)
         VALUES (?,?,?,?,?,?,?,?)`,
        [
          context.organizationId,
          input.name,
          input.description ?? null,
          input.objective,
          input.startDate ?? null,
          input.endDate ?? null,
          input.status ?? 'ACTIVE',
          userId,
        ],
      );
      await saveFeedingItems(connection, result.insertId, items);
      if (zoneIds.length) await assignFeedingZones(connection, result.insertId, input, zoneIds);
      else
        // Sin zonas el plan queda vinculado solo al rancho (compatibilidad con la app móvil).
        await connection.execute(
          `INSERT INTO feeding_assignments (feeding_plan_id,ranch_id,start_date,end_date,status) VALUES (?,?,COALESCE(?,CURRENT_DATE),?,'ACTIVE')`,
          [result.insertId, input.ranchId, input.startDate ?? null, input.endDate ?? null],
        );
      await connection.commit();
      await feedingConsumptionService.processDue(input.ranchId);
      return { id: result.insertId, message: 'Plan de alimentación registrado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async updateFeedingPlan(userId: number, planId: number, input: FeedingPlanInput) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    // Se cierra primero el consumo pendiente para que los días anteriores usen la ración vigente.
    await feedingConsumptionService.processDue(input.ranchId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [plans] = await connection.query<RowDataPacket[]>(
        `SELECT fp.id,fp.status FROM feeding_plans fp
         WHERE fp.id=? AND fp.organization_id=? AND fp.created_by=?
         AND EXISTS (SELECT 1 FROM feeding_assignments fa WHERE fa.feeding_plan_id=fp.id AND fa.ranch_id=?)
         FOR UPDATE`,
        [planId, context.organizationId, userId, input.ranchId],
      );
      const plan = plans[0];
      if (!plan) throw new AppError(403, 'Solo puedes editar planes creados por tu cuenta.');
      const zoneIds = await validFeedingZones(connection, input, planId);
      const items = await validFeedingItems(connection, Number(context.organizationId), input);
      const status = input.status ?? String(plan.status);
      await connection.execute(
        'UPDATE feeding_plans SET name=?,description=?,objective=?,start_date=?,end_date=?,status=? WHERE id=?',
        [
          input.name,
          input.description ?? null,
          input.objective,
          input.startDate ?? null,
          input.endDate ?? null,
          status,
          planId,
        ],
      );
      await connection.execute('DELETE FROM feeding_plan_items WHERE feeding_plan_id=?', [planId]);
      await saveFeedingItems(connection, planId, items);
      const [current] = await connection.query<RowDataPacket[]>(
        `SELECT zone_id zoneId FROM feeding_assignments
         WHERE feeding_plan_id=? AND ranch_id=? AND zone_id IS NOT NULL AND status='ACTIVE'`,
        [planId, input.ranchId],
      );
      const currentZones = current.map((row) => Number(row.zoneId));
      const removed = currentZones.filter((zoneId) => !zoneIds.includes(zoneId));
      if (removed.length)
        await connection.query(
          `UPDATE feeding_assignments SET status='COMPLETED',end_date=CURDATE()
           WHERE feeding_plan_id=? AND status='ACTIVE' AND zone_id IN (?)`,
          [planId, removed],
        );
      await assignFeedingZones(
        connection,
        planId,
        input,
        zoneIds.filter((zoneId) => !currentZones.includes(zoneId)),
      );
      // Las zonas que siguen asignadas toman las nuevas fechas; el inicio solo cambia si aún no hubo consumo.
      await connection.execute(
        `UPDATE feeding_assignments fa SET fa.end_date=?,
         fa.start_date=IF(EXISTS (SELECT 1 FROM feeding_records fr WHERE fr.feeding_assignment_id=fa.id),
           fa.start_date,GREATEST(COALESCE(?,CURDATE()),CURDATE()))
         WHERE fa.feeding_plan_id=? AND fa.status='ACTIVE' AND fa.zone_id IS NOT NULL`,
        [input.endDate ?? null, input.startDate ?? null, planId],
      );
      // Al reanudar un plan pausado no se cobran los días en pausa.
      if (plan.status === 'PAUSED' && status === 'ACTIVE')
        await connection.execute(
          `UPDATE feeding_assignments SET start_date=GREATEST(start_date,CURDATE())
           WHERE feeding_plan_id=? AND status='ACTIVE'`,
          [planId],
        );
      if (status === 'COMPLETED' || status === 'CANCELLED')
        await connection.execute(
          `UPDATE feeding_assignments SET status=?,end_date=COALESCE(end_date,CURDATE())
           WHERE feeding_plan_id=? AND status='ACTIVE'`,
          [status, planId],
        );
      await connection.commit();
      await feedingConsumptionService.processDue(input.ranchId);
      return { message: 'Plan de alimentación actualizado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};

type FeedingPlanInput = {
  ranchId: number;
  name: string;
  objective: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  status?: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  // Consumo diario de cada corral asignado.
  items?: Array<{ inventoryItemId: number; dailyQuantity: number }>;
  zoneIds?: number[];
};

async function validFeedingItems(
  connection: PoolConnection,
  organizationId: number,
  input: FeedingPlanInput,
) {
  const items = input.items ?? [];
  if (!items.length) return [];
  const ids = items.map((item) => item.inventoryItemId);
  if (new Set(ids).size !== ids.length)
    throw new AppError(400, 'Cada producto del inventario solo puede aparecer una vez en el plan.');
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT id,name,unit,unit_cost unitCost FROM inventory_items
     WHERE organization_id=? AND is_active=1 AND category IN ('FOOD','SUPPLY','OTHER') AND id IN (?)`,
    [organizationId, ids],
  );
  if (rows.length !== ids.length)
    throw new AppError(400, 'Alguno de los productos no es un alimento válido del inventario.');
  // Corrales con animales: la cantidad por corral no puede superar lo que comen sus bovinos.
  const [zones] = input.zoneIds?.length
    ? await connection.query<RowDataPacket[]>(
        `SELECT z.name,COUNT(a.id) heads FROM zones z
         LEFT JOIN animals a ON a.current_zone_id=z.id AND a.animal_status='ACTIVE' AND a.deleted_at IS NULL
         WHERE z.id IN (?) GROUP BY z.id HAVING heads>0`,
        [input.zoneIds],
      )
    : [[] as RowDataPacket[]];
  const valid = items.map((item) => {
    const row = rows.find((candidate) => Number(candidate.id) === item.inventoryItemId)!;
    const unit = String(row.unit);
    const range = cattleRationRange(unit);
    if (item.dailyQuantity < range.min)
      throw new AppError(
        400,
        `El consumo de ${String(row.name)} debe ser de al menos ${range.min} ${unit} por corral al día.`,
      );
    for (const zone of zones) {
      const maximum = clean(range.max * Number(zone.heads));
      if (item.dailyQuantity > maximum)
        throw new AppError(
          400,
          `${String(zone.name)} tiene ${Number(zone.heads)} animal(es): el consumo de ${String(row.name)} no puede superar ${maximum} ${unit} al día.`,
        );
    }
    return {
      ...item,
      unit,
      unitCost: Number(row.unitCost ?? 0),
      kg: range.toKg ? item.dailyQuantity * range.toKg : 0,
    };
  });
  const totalKg = valid.reduce((sum, item) => sum + item.kg, 0);
  for (const zone of zones)
    if (totalKg > MAX_RATION_KG * Number(zone.heads))
      throw new AppError(
        400,
        `El plan suma ${Math.round(totalKg * 100) / 100} kg al día y ${String(zone.name)} tiene ${Number(zone.heads)} animal(es); un bovino no consume más de ${MAX_RATION_KG} kg diarios.`,
      );
  return valid;
}

// Límites diarios por bovino: desde un suplemento mineral (~20 g) hasta forraje verde o ensilaje (~80 kg).
const MIN_RATION_KG = 0.02;
const MAX_RATION_KG = 80;
const massToKg: Record<string, number> = { mg: 0.000001, g: 0.001, kg: 1, t: 1000 };
const volumeToL: Record<string, number> = { mL: 0.001, L: 1, gal: 3.785 };
const clean = (value: number) => Number(value.toPrecision(6));
function cattleRationRange(unit: string) {
  if (massToKg[unit])
    return {
      min: clean(MIN_RATION_KG / massToKg[unit]),
      max: clean(MAX_RATION_KG / massToKg[unit]),
      toKg: massToKg[unit],
    };
  // Líquidos (melaza, suero, agua medicada): hasta 150 L por animal al día.
  if (volumeToL[unit])
    return { min: clean(0.02 / volumeToL[unit]), max: clean(150 / volumeToL[unit]), toKg: 0 };
  return { min: 0.01, max: 10, toKg: 0 };
}

async function validFeedingZones(
  connection: PoolConnection,
  input: FeedingPlanInput,
  planId?: number,
) {
  const zoneIds = [...new Set(input.zoneIds ?? [])];
  if (!zoneIds.length) return [];
  const [zones] = await connection.query<RowDataPacket[]>(
    "SELECT id FROM zones WHERE ranch_id=? AND status='ACTIVE' AND id IN (?)",
    [input.ranchId, zoneIds],
  );
  if (zones.length !== zoneIds.length)
    throw new AppError(400, 'Alguna de las zonas no pertenece al rancho activo.');
  const [busy] = await connection.query<RowDataPacket[]>(
    `SELECT z.name zoneName,fp.name planName FROM feeding_assignments fa
     JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id JOIN zones z ON z.id=fa.zone_id
     WHERE fa.zone_id IN (?) AND fa.status='ACTIVE' AND fp.status IN ('DRAFT','ACTIVE','PAUSED')
     AND fp.id<>? LIMIT 1`,
    [zoneIds, planId ?? 0],
  );
  if (busy[0])
    throw new AppError(
      409,
      `${String(busy[0].zoneName)} ya tiene asignado el plan ${String(busy[0].planName)}. Finalízalo o quita la zona de ese plan primero.`,
    );
  return zoneIds;
}

async function saveFeedingItems(
  connection: PoolConnection,
  planId: number,
  items: Awaited<ReturnType<typeof validFeedingItems>>,
) {
  for (const item of items)
    await connection.execute(
      `INSERT INTO feeding_plan_items (feeding_plan_id,inventory_item_id,daily_quantity_per_animal,unit,estimated_unit_cost)
       VALUES (?,?,?,?,?)`,
      [planId, item.inventoryItemId, item.dailyQuantity, item.unit, item.unitCost],
    );
}

async function assignFeedingZones(
  connection: PoolConnection,
  planId: number,
  input: FeedingPlanInput,
  zoneIds: number[],
) {
  // El consumo empieza como pronto hoy: registrar un plan con fecha pasada no descuenta días retroactivos.
  for (const zoneId of zoneIds)
    await connection.execute(
      `INSERT INTO feeding_assignments (feeding_plan_id,zone_id,ranch_id,start_date,end_date,status)
       VALUES (?,?,?,GREATEST(COALESCE(?,CURDATE()),CURDATE()),?,'ACTIVE')`,
      [planId, zoneId, input.ranchId, input.startDate ?? null, input.endDate ?? null],
    );
}
