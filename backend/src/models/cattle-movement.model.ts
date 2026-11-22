import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { assertZoneAvailable } from './animal-validation.model.js';
import { mysqlDateTime } from '../utils/mysql-values.js';
import { access } from './ranch-access.model.js';

export const movementModel = {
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
};
