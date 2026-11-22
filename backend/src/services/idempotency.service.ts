import { createHash } from 'node:crypto';
import { AppError } from '../errors/app-error.js';
import { persistOperation, type OperationResult } from '../models/idempotency.model.js';

export async function idempotentOperation(
  userId: number,
  key: string,
  request: unknown,
  operation: () => Promise<OperationResult>,
): Promise<OperationResult> {
  if (!/^[A-Za-z0-9:_-]{8,128}$/.test(key))
    throw new AppError(400, 'El identificador de operación no es válido.');
  const hash = createHash('sha256').update(JSON.stringify(request)).digest('hex');
  return persistOperation(userId, key, hash, operation);
}
