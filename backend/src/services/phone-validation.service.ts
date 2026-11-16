import type { PoolConnection } from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../middleware/error-handler.js';
import { transactionLocks } from '../config/request-transaction.js';

export const normalizePhone = (phone: string) => phone.trim().replace(/[\s-]/g, '');

// Códigos de los países donde opera la app. Un mismo número puede estar guardado con código
// (+59175985105) o sin él (75985105): ambos se comparan por su parte nacional.
const COUNTRY_CODES = ['591', '54', '52', '56'];
const MIN_INTERNATIONAL_DIGITS = 11;

/** Dígitos del número sin el código de país (si lo tiene). */
export const nationalDigits = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= MIN_INTERNATIONAL_DIGITS)
    for (const code of COUNTRY_CODES) if (digits.startsWith(code)) return digits.slice(code.length);
  return digits;
};

/** Serializa registro y edición del mismo teléfono, incluso entre instancias de la API. */
export async function withUniquePhone<T>(
  phone: string | undefined,
  userId: number | null,
  write: (connection: PoolConnection, phone: string | null) => Promise<T>,
): Promise<T> {
  const normalized = phone ? normalizePhone(phone) : null;
  const national = normalized ? nationalDigits(normalized) : null;
  const connection = await databasePool.getConnection();
  const lockName = national ? `ganadoia:phone:${national}` : null;
  let locked = false;
  try {
    if (lockName) {
      const [locks] = await connection.query<RowDataPacket[]>('SELECT GET_LOCK(?, 10) acquired', [
        lockName,
      ]);
      locked = Number(locks[0]?.acquired) === 1;
      if (!locked) throw new AppError(503, 'No se pudo validar el teléfono. Inténtalo nuevamente.');
      // Candidatos cuyo número termina en la parte nacional; luego se confirma comparando la parte
      // nacional exacta para no confundir números distintos que solo comparten el final.
      const [candidates] = await connection.query<RowDataPacket[]>(
        `SELECT id,phone FROM users
         WHERE REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), '+', ''), ' ', ''), '-', ''), CHAR(9), ''), CHAR(10), ''), CHAR(13), '') LIKE CONCAT('%', ?)
         AND deleted_at IS NULL AND (? IS NULL OR id <> ?)`,
        [national, userId, userId],
      );
      if (candidates.some((candidate) => nationalDigits(String(candidate.phone)) === national)) {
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
