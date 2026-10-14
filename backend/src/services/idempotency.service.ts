import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { RowDataPacket } from 'mysql2';
import { rawDatabasePool } from '../config/database.js';
import {
  requestTransaction,
  transactionConnection,
  transactionLocks,
} from '../config/request-transaction.js';
import { AppError } from '../middleware/error-handler.js';

type Result = { status: number; body: unknown };

export async function ensureOperationStorage() {
  const sql = await readFile(
    new URL('../../../database/migrations/029_idempotent_operations.sql', import.meta.url),
    'utf8',
  );
  await rawDatabasePool.query(sql);
}

export async function idempotentOperation(
  userId: number,
  key: string,
  request: unknown,
  operation: () => Promise<Result>,
): Promise<Result> {
  if (!/^[A-Za-z0-9:_-]{8,128}$/.test(key))
    throw new AppError(400, 'El identificador de operación no es válido.');
  const hash = createHash('sha256').update(JSON.stringify(request)).digest('hex');
  const connection = await rawDatabasePool.getConnection();
  const locks = new Set<string>();
  try {
    await connection.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await connection.beginTransaction();
    // La clave primaria bloquea también reintentos simultáneos de otra instancia de la API.
    await connection.execute(
      'INSERT INTO api_operations (user_id,operation_key,request_hash) VALUES (?,?,?) ON DUPLICATE KEY UPDATE operation_key=VALUES(operation_key)',
      [userId, key, hash],
    );
    const [rows] = await connection.query<RowDataPacket[]>(
      'SELECT request_hash,response_status,response_body FROM api_operations WHERE user_id=? AND operation_key=? FOR UPDATE',
      [userId, key],
    );
    const saved = rows[0];
    if (!saved || saved.request_hash !== hash)
      throw new AppError(409, 'Este identificador ya se usó para otro cambio.');
    let result: Result;
    if (saved.response_status) {
      result = {
        status: Number(saved.response_status),
        body:
          typeof saved.response_body === 'string'
            ? JSON.parse(saved.response_body)
            : saved.response_body,
      };
    } else {
      result = await transactionLocks.run(locks, () =>
        requestTransaction.run(transactionConnection(connection), operation),
      );
      const responseBody = JSON.stringify(result.body);
      if (responseBody === undefined)
        throw new Error('La operación idempotente terminó sin respuesta JSON.');
      await connection.execute(
        'UPDATE api_operations SET response_status=?,response_body=? WHERE user_id=? AND operation_key=?',
        [result.status, responseBody, userId, key],
      );
    }
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    try {
      for (const lock of locks) await connection.query('SELECT RELEASE_LOCK(?)', [lock]);
    } finally {
      connection.release();
    }
  }
}
