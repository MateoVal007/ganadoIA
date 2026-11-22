import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { notifyManagers } from './notification.model.js';
import { access } from './ranch-access.model.js';

export const animalLifecycleModel = {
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
      if (amount <= 0)
        throw new AppError(
          409,
          'Registra un valor estimado mayor a cero antes de marcar el animal como vendido.',
        );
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
};
