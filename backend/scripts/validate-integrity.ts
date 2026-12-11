import { ensureOperationStorage } from '../src/models/idempotency.model.js';
import assert from 'node:assert/strict';
import express from 'express';
import { randomUUID } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool, rawDatabasePool } from '../src/config/database.js';
import { idempotentOperation } from '../src/services/idempotency.service.js';
import {
  birthDateSchema,
  inventoryQuantity,
  monetaryValue,
} from '../src/validators/record-validation.js';
import { withUniquePhone } from '../src/models/phone.model.js';
import { idempotentHandler } from '../src/middleware/async-handler.js';
import { AppError } from '../src/errors/app-error.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { requireActiveSubscription } from '../src/middleware/require-active-subscription.js';

// Tabla aislada y claves de prueba: nunca inserta animales, vacunas ni usuarios reales.
const table = `qa_integrity_${randomUUID().replaceAll('-', '')}`;
const prefix = `qa:${randomUUID()}:`;
const userId = 0;
await ensureOperationStorage();
await rawDatabasePool.query(
  `CREATE TABLE ${table} (id INT AUTO_INCREMENT PRIMARY KEY, label VARCHAR(100)) ENGINE=InnoDB`,
);
let executions = 0;
const write = async (label: string) => {
  executions++;
  const [result] = await databasePool.execute<ResultSetHeader>(
    `INSERT INTO ${table} (label) VALUES (?)`,
    [label],
  );
  return { status: 201, body: { id: result.insertId, label } };
};
try {
  const key = `${prefix}retry`;
  const first = await idempotentOperation(userId, key, { weight: 300 }, () => write('retry'));
  const repeated = await Promise.all(
    Array.from({ length: 5 }, () =>
      idempotentOperation(userId, key, { weight: 300 }, () => write('retry')),
    ),
  );
  repeated.forEach((result) => assert.deepEqual(result, first));
  assert.equal(executions, 1, 'Los reintentos deben ejecutar la escritura una sola vez');
  await assert.rejects(
    idempotentOperation(userId, key, { weight: 400 }, () => write('conflict')),
    (error: unknown) => error instanceof Error && 'statusCode' in error && error.statusCode === 409,
  );
  const concurrentKey = `${prefix}concurrent`;
  await Promise.all(
    Array.from({ length: 5 }, () =>
      idempotentOperation(userId, concurrentKey, { vaccine: 'A' }, () => write('concurrent')),
    ),
  );
  assert.equal(executions, 2, 'Solicitudes simultáneas deben compartir el resultado');
  await assert.rejects(
    idempotentOperation(userId, `${prefix}rollback`, {}, async () => {
      const inner = await databasePool.getConnection();
      await inner.beginTransaction();
      await inner.execute(`INSERT INTO ${table} (label) VALUES ('rollback')`);
      await inner.commit();
      inner.release();
      throw new Error('simulated failure before receipt');
    }),
    /simulated failure/,
  );
  const [counts] = await rawDatabasePool.query<RowDataPacket[]>(
    `SELECT COUNT(*) count FROM ${table} WHERE label='rollback'`,
  );
  assert.equal(Number(counts[0]?.count), 0, 'El registro y el recibo deben revertirse juntos');
  await idempotentOperation(userId, `${prefix}rollback`, {}, () => write('recovered'));
  const differentUsers = await idempotentOperation(1, key, { weight: 300 }, () =>
    write('other-user'),
  );
  assert.notDeepEqual(differentUsers, first, 'La clave debe estar aislada por usuario');
  await idempotentOperation(userId, `${prefix}phone-lock`, {}, async () => {
    const result = await withUniquePhone('+999000000000001', null, () => write('phone-lock'));
    const [locks] = await rawDatabasePool.query<RowDataPacket[]>(
      "SELECT IS_USED_LOCK('ganadoia:phone:999000000000001') owner",
    );
    assert.ok(locks[0]?.owner, 'El bloqueo del teléfono debe durar hasta el commit exterior');
    return result;
  });
  const [released] = await rawDatabasePool.query<RowDataPacket[]>(
    "SELECT IS_USED_LOCK('ganadoia:phone:999000000000001') owner",
  );
  assert.equal(released[0]?.owner, null);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use((request, _response, next) => {
    request.auth = { sub: '0', email: 'qa@example.invalid', purpose: 'access' };
    next();
  });
  app.use('/api/owner', requireActiveSubscription);
  const controller = idempotentHandler(async (request, response) => {
    const result = await write(request.body.fail ? 'http-rollback' : 'http');
    if (request.body.fail) throw new AppError(400, 'QA validation error');
    response.status(request.method === 'PUT' ? 200 : result.status).json(result.body);
  });
  app.post('/api/owner/qa', controller);
  app.put('/api/owner/qa', controller);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}/api/owner/qa`;
    const send = (key: string, body: unknown) =>
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify(body),
      });
    const response = await send(`${prefix}http`, { weight: 300 });
    assert.equal(response.status, 201);
    const original = await response.json();
    const replay = await send(`${prefix}http`, { weight: 300 });
    assert.equal(replay.status, 201);
    assert.deepEqual(await replay.json(), original);
    const update = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `${prefix}http-put` },
      body: JSON.stringify({ weight: 350 }),
    });
    assert.equal(update.status, 200);
    const invalid = await send(`${prefix}http-failure`, { fail: true });
    assert.equal(invalid.status, 400);
    const [rolledBack] = await rawDatabasePool.query<RowDataPacket[]>(
      `SELECT COUNT(*) count FROM ${table} WHERE label='http-rollback'`,
    );
    assert.equal(Number(rolledBack[0]?.count), 0);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
  assert.equal(birthDateSchema.safeParse('2022-03-14').success, true);
  assert.equal(birthDateSchema.safeParse('2999-01-01').success, false);
  assert.equal(birthDateSchema.safeParse('2026-02-30').success, false);
  assert.equal(monetaryValue.safeParse(1e20).success, false);
  assert.equal(inventoryQuantity.safeParse(-1).success, false);
  console.log(
    'PASS: reintentos, concurrencia, rollback atómico, aislamiento de usuarios y validaciones.',
  );
} finally {
  await rawDatabasePool.execute(
    'DELETE FROM api_operations WHERE user_id IN (0,1) AND operation_key LIKE ?',
    [`${prefix}%`],
  );
  await rawDatabasePool.query(`DROP TABLE ${table}`);
  await rawDatabasePool.end();
}
