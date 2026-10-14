import type { RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { AppError } from '../middleware/error-handler.js';

export async function assertZoneAvailable(
  ranchId: number,
  zoneId: number,
  animalId?: number,
  connection?: PoolConnection,
) {
  const executor = connection ?? databasePool;
  const [zones] = await executor.query<RowDataPacket[]>(
    "SELECT id,capacity FROM zones WHERE id=? AND ranch_id=? AND status='ACTIVE' FOR UPDATE",
    [zoneId, ranchId],
  );
  if (!zones[0]) throw new AppError(400, 'La zona seleccionada no pertenece al rancho activo.');
  const [counts] = await executor.query<RowDataPacket[]>(
    "SELECT COUNT(*) occupancy FROM animals WHERE current_zone_id=? AND animal_status='ACTIVE' AND deleted_at IS NULL AND (? IS NULL OR id<>?)",
    [zoneId, animalId ?? null, animalId ?? null],
  );
  if (zones[0].capacity !== null && Number(counts[0]?.occupancy) >= Number(zones[0].capacity))
    throw new AppError(409, 'La zona o corral seleccionado alcanzó su capacidad.');
}

export async function assertWeighingDate(ranchId: number, animalId: number, date: string) {
  const [animals] = await databasePool.query<RowDataPacket[]>(
    "SELECT id,DATE_FORMAT(birth_date,'%Y-%m-%d') birthDate FROM animals WHERE id=? AND ranch_id=? AND deleted_at IS NULL AND animal_status='ACTIVE' FOR UPDATE",
    [animalId, ranchId],
  );
  if (!animals[0])
    throw new AppError(400, 'El animal no está activo o no pertenece al rancho seleccionado.');
  const utcDate = new Date(date).toISOString();
  if (animals[0].birthDate && utcDate.slice(0, 10) < String(animals[0].birthDate))
    throw new AppError(400, 'El pesaje no puede ser anterior al nacimiento del animal.');
  const [weights] = await databasePool.query<RowDataPacket[]>(
    "SELECT DATE_FORMAT(MAX(weighing_date),'%Y-%m-%d %H:%i:%s') latest FROM animal_weights WHERE animal_id=?",
    [animalId],
  );
  if (
    weights[0]?.latest &&
    utcDate.slice(0, 16).replace('T', ' ') < String(weights[0].latest).slice(0, 16)
  )
    throw new AppError(400, 'El nuevo pesaje no puede ser anterior al último registrado.');
}
