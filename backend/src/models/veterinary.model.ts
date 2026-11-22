import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { assertWeighingDate } from './animal-validation.model.js';
import { notifyManagers } from './notification.model.js';
import { mysqlDateTime } from '../utils/mysql-values.js';
import { access } from './ranch-access.model.js';

export async function assertClinicalDate(
  ranchId: number,
  animalId: number,
  day: string,
  connection?: PoolConnection,
) {
  const [animals] = await (connection ?? databasePool).query<RowDataPacket[]>(
    "SELECT id,DATE_FORMAT(birth_date,'%Y-%m-%d') birthDate FROM animals WHERE id=? AND ranch_id=? AND deleted_at IS NULL AND animal_status='ACTIVE' FOR UPDATE",
    [animalId, ranchId],
  );
  if (!animals[0]) throw new AppError(400, 'El animal no está activo o no pertenece al rancho.');
  if (animals[0].birthDate && day.slice(0, 10) < String(animals[0].birthDate))
    throw new AppError(400, 'La fecha de atención no puede ser anterior al nacimiento del animal.');
}

export const veterinaryModel = {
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
    await assertClinicalDate(input.ranchId, input.animalId, input.applicationDate);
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
         AND a.deleted_at IS NULL AND a.animal_status='ACTIVE' AND va.next_dose_date IS NOT NULL AND va.next_dose_date<=CURRENT_DATE`,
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
      await assertClinicalDate(input.ranchId, input.animalId, input.startDate, connection);
      for (const treatmentName of input.treatmentNames) {
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO treatments (animal_id,name,description,start_date,expected_end_date,treatment_status,actual_end_date,veterinarian_id,observations) VALUES (?,?,?,?,?,?,IF(?='COMPLETED',CURRENT_DATE,NULL),?,?)`,
          [
            input.animalId,
            treatmentName,
            input.description ?? null,
            input.startDate,
            input.endDate ?? null,
            input.status,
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
         AND t.start_date<=CURRENT_DATE AND a.deleted_at IS NULL AND a.animal_status='ACTIVE'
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
};
