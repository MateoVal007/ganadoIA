import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { currencyForCountry } from '../infrastructure/exchange-rates.js';
import { mysqlDateTime, dbValues } from '../utils/mysql-values.js';
import { access, organizationCountry, type RoleName } from './ranch-access.model.js';
import { assertClinicalDate } from './veterinary.model.js';

export const recordEditModel = {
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
    if (entity === 'vaccinations' || entity === 'treatments') {
      const [records] = await databasePool.query<RowDataPacket[]>(
        `SELECT r.animal_id animalId FROM ${entity} r JOIN animals a ON a.id=r.animal_id
         WHERE r.id=? AND r.veterinarian_id=? AND a.ranch_id=? FOR UPDATE`,
        [id, userId, ranchId],
      );
      if (!records[0]) throw new AppError(403, 'No puedes editar este registro veterinario.');
      await assertClinicalDate(
        ranchId,
        Number(records[0].animalId),
        String(input.applicationDate ?? input.startDate),
      );
    }
    let result: ResultSetHeader;
    if (entity === 'animals') {
      const [animals] = await databasePool.query<RowDataPacket[]>(
        "SELECT id,current_zone_id,created_by,DATE_FORMAT(birth_date,'%Y-%m-%d') birthDate FROM animals WHERE id=? AND ranch_id=? AND animal_status='ACTIVE' AND deleted_at IS NULL FOR UPDATE",
        [id, ranchId],
      );
      if (!animals[0])
        throw new AppError(404, 'El animal no está activo o no pertenece al rancho.');
      if (input.zoneId != null && Number(input.zoneId) !== Number(animals[0].current_zone_id))
        throw new AppError(400, 'La ubicación solo se cambia desde Movimiento de vacas.');
      if (permission.role === 'Colaborador' && Number(animals[0].created_by) !== userId)
        throw new AppError(403, 'Solo puedes editar animales registrados por tu cuenta.');
      if (input.birthDate && input.birthDate !== animals[0].birthDate) {
        const [history] = await databasePool.query<RowDataPacket[]>(
          `SELECT 1 FROM animal_weights WHERE animal_id=? AND weighing_date<?
           UNION ALL SELECT 1 FROM animal_movements WHERE animal_id=? AND movement_date<?
           UNION ALL SELECT 1 FROM vaccinations WHERE animal_id=? AND application_date<?
           UNION ALL SELECT 1 FROM treatments WHERE animal_id=? AND start_date<? LIMIT 1`,
          [id, input.birthDate, id, input.birthDate, id, input.birthDate, id, input.birthDate],
        );
        if (history.length)
          throw new AppError(409, 'Hay registros del animal anteriores a esa fecha de nacimiento.');
      }
      const [duplicates] = await databasePool.query<RowDataPacket[]>(
        'SELECT id FROM animals WHERE organization_id=? AND id<>? AND deleted_at IS NULL AND ear_tag=?',
        [permission.organizationId, id, input.earTag],
      );
      if (duplicates.length) throw new AppError(409, 'La caravana ya está registrada.');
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
      await databasePool.query('SELECT id FROM ranches WHERE id=? FOR UPDATE', [ranchId]);
      const [zone] = await databasePool.query<RowDataPacket[]>(
        "SELECT id FROM zones WHERE id=? AND ranch_id=? AND status='ACTIVE' FOR UPDATE",
        [id, ranchId],
      );
      if (!zone.length) throw new AppError(404, 'La zona no pertenece al rancho.');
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
         SET t.name=?,t.description=?,t.start_date=?,t.expected_end_date=?,t.treatment_status=?,t.actual_end_date=IF(? = 'COMPLETED', CURRENT_DATE, NULL),t.observations=?
         WHERE t.id=? AND a.ranch_id=? AND t.veterinarian_id=?
           AND t.treatment_status NOT IN ('COMPLETED','CANCELLED')
           AND (t.expected_end_date IS NULL OR t.expected_end_date>CURRENT_DATE)`,
        dbValues(
          input.name,
          input.description,
          input.startDate,
          input.endDate,
          input.status,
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
          `SELECT b.id,b.quantity FROM inventory_batches b JOIN warehouses w ON w.id=b.warehouse_id
           WHERE b.inventory_item_id=? AND w.ranch_id=? ORDER BY b.id DESC FOR UPDATE`,
          [id, ranchId],
        );
        if (!batches.length)
          throw new AppError(409, 'El producto ya no tiene lotes en este rancho.');
        // El formulario muestra el total de los lotes. Se ajusta solo la diferencia, en milésimas.
        const quantities = batches.map((batch) => Math.round(Number(batch.quantity) * 1000));
        let delta =
          Math.round(Number(input.quantity) * 1000) - quantities.reduce((a, b) => a + b, 0);
        for (const [index, batch] of batches.entries()) {
          if (!delta) break;
          const adjustment = Math.max(delta, -quantities[index]!);
          if (adjustment)
            await databasePool.execute('UPDATE inventory_batches SET quantity=? WHERE id=?', [
              (quantities[index]! + adjustment) / 1000,
              batch.id,
            ]);
          delta -= adjustment;
        }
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
};
