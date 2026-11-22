import { readFile } from 'node:fs/promises';
import { rawDatabasePool } from '../config/database.js';
import type { RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';

function ranchPrefix(name: string) {
  const words = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .match(/\p{L}+/gu);
  if (!words?.length) return 'GAN';
  if (words.length === 1) return Array.from(words[0]!).slice(0, 3).join('');
  return words.slice(0, 3).map((word) => Array.from(word)[0]).join('');
}

/** Se reserva en la misma transacción del alta, con la organización bloqueada. */
export async function allocateAnimalCodes(
  connection: PoolConnection,
  organizationId: number,
  ranchId: number,
  ranchName: string,
  count: number,
) {
  if (count === 0) return [];
  const [sequences] = await connection.query<RowDataPacket[]>(
    'SELECT last_number FROM ranch_animal_sequences WHERE ranch_id=? FOR UPDATE',
    [ranchId],
  );
  let lastNumber = Number(sequences[0]?.last_number ?? 0);
  const prefix = ranchPrefix(ranchName);
  const codes: string[] = [];
  while (codes.length < count) {
    lastNumber += 1;
    const code = `${prefix}-${String(lastNumber).padStart(4, '0')}`;
    // Incluye bajas y códigos anteriores a la numeración automática.
    const [existing] = await connection.query<RowDataPacket[]>(
      'SELECT id FROM animals WHERE organization_id=? AND code=? LIMIT 1 FOR UPDATE',
      [organizationId, code],
    );
    if (!existing.length) codes.push(code);
  }
  await connection.execute(
    'INSERT INTO ranch_animal_sequences (ranch_id,last_number) VALUES (?,?) ON DUPLICATE KEY UPDATE last_number=?',
    [ranchId, lastNumber, lastNumber],
  );
  return codes;
}

export async function ensureAnimalCodeStorage() {
  await rawDatabasePool.query(
  await readFile(new URL('../../../database/migrations/032_ranch_animal_sequences.sql', import.meta.url), 'utf8'),
);
}
