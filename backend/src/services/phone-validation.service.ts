import type { PoolConnection } from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../middleware/error-handler.js';
import { transactionLocks } from '../config/request-transaction.js';

export const normalizePhone = (phone: string) => phone.trim().replace(/[\s-]/g, '');

/** Serializa registro y edición del mismo teléfono, incluso entre instancias de la API. */
export async function withUniquePhone<T>(
  phone: string | undefined,
  userId: number | null,
  write: (connection: PoolConnection, phone: string | null) => Promise<T>,
): Promise<T> {
  const normalized = phone ? normalizePhone(phone) : null;
  const digits = normalized?.replace(/^\+/, '');
  const connection = await databasePool.getConnection();
  const lockName = digits ? `ganadoia:phone:${digits}` : null;
  let locked = false;
  try {
    if (lockName) {
      const [locks] = await connection.query<RowDataPacket[]>('SELECT GET_LOCK(?, 10) acquired', [
        lockName,
      ]);
      locked = Number(locks[0]?.acquired) === 1;
      if (!locked) throw new AppError(503, 'No se pudo validar el teléfono. Inténtalo nuevamente.');
      const [duplicates] = await connection.query<RowDataPacket[]>(
        `SELECT id FROM users
         WHERE REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), '+', ''), ' ', ''), '-', ''), CHAR(9), ''), CHAR(10), ''), CHAR(13), '') = ?
         AND deleted_at IS NULL AND (? IS NULL OR id <> ?) LIMIT 1`,
        [digits, userId, userId],
      );
      if (duplicates.length) {
        throw new AppError(409, 'Ya existe una cuenta con ese teléfono.', 'PHONE_ALREADY_USED');
      }
    }
    return await write(connection, normalized);
  } finally {
    try {
      if (locked && lockName) {
        const deferred = transactionLocks.getStore();
        if (deferred) deferred.add(lockName);
        else await connection.query('SELECT RELEASE_LOCK(?)', [lockName]);
      }
    } finally {
      connection.release();
    }
  }
}
