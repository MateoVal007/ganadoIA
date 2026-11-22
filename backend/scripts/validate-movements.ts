import assert from 'node:assert/strict';
import type { PoolConnection } from 'mysql2/promise';
import { requestTransaction, transactionConnection } from '../src/config/request-transaction.js';
import { rawDatabasePool } from '../src/config/database.js';
import type { RowDataPacket } from 'mysql2';
import { movementModel } from '../src/models/cattle-movement.model.js';
import { recordEditModel } from '../src/models/record-edit.model.js';

let role = 'Colaborador';
let active = true;
let zoneExists = true;
let occupancy = 1;
let latest: string | null = null;
let failLocation = false;
const writes: Array<{ sql: string; values: unknown[] }> = [];
let commits = 0;
let rollbacks = 0;
const connection = {
  beginTransaction: async () => {},
  commit: async () => {
    commits++;
  },
  rollback: async () => {
    rollbacks++;
  },
  release: () => {},
  query: async (sql: string) => {
    if (sql.includes('CASE WHEN o.owner_user_id')) return [[{ role, organizationId: 3 }], []];
    if (sql.includes('MAX(movement_date)')) return [[{ latest }], []];
    if (sql.includes('COUNT(*) occupancy')) return [[{ occupancy }], []];
    if (sql.includes('FROM zones')) return [zoneExists ? [{ id: 2, capacity: 2 }] : [], []];
    if (sql.includes('FROM animals'))
      return [active ? [{ id: 9, current_zone_id: 1, birthDate: '2022-03-14' }] : [], []];
    throw new Error(`Unexpected query: ${sql}`);
  },
  execute: async (sql: string, values: unknown[]) => {
    writes.push({ sql, values });
    if (failLocation && sql.includes('UPDATE animals')) throw new Error('Location write failed');
    return [{ insertId: 11, affectedRows: 1 }, []];
  },
} as unknown as PoolConnection;
const input = {
  ranchId: 1,
  animalId: 9,
  originZoneId: 1,
  destinationZoneId: 2,
  date: '2026-10-13T12:00:00Z',
  reason: 'Rotación de pastoreo',
};
await requestTransaction.run(connection, async () => {
  const result = await movementModel.createMovement(7, input);
  assert.equal(result.id, 11);
  assert.equal(commits, 1);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[0].values, [9, 1, 1, 1, 2, '2026-10-13 12:00:00', input.reason, 7]);
  assert.deepEqual(writes[1].values, [2, 9, 1]);
  writes.length = 0;
  await assert.rejects(
    movementModel.createMovement(7, { ...input, originZoneId: null }),
    /ubicación.*cambió/,
  );
  await assert.rejects(
    movementModel.createMovement(7, { ...input, destinationZoneId: 1 }),
    /diferente/,
  );
  zoneExists = false;
  await assert.rejects(movementModel.createMovement(7, input), /no pertenece/);
  zoneExists = true;
  occupancy = 2;
  await assert.rejects(movementModel.createMovement(7, input), /capacidad/);
  occupancy = 1;
  active = false;
  await assert.rejects(movementModel.createMovement(7, input), /no está activo/);
  active = true;
  latest = '2026-10-14 12:00:00';
  await assert.rejects(movementModel.createMovement(7, input), /último registrado/);
  latest = null;
  await assert.rejects(
    movementModel.createMovement(7, { ...input, date: '2020-01-01T12:00:00Z' }),
    /nacimiento/,
  );
  assert.equal(writes.length, 0, 'Las validaciones deben ejecutarse antes de escribir');
  role = 'Propietario';
  await assert.rejects(movementModel.createMovement(7, input), /rol/);
  await assert.rejects(
    recordEditModel.updateRecord(7, 'animals', 9, { ranchId: 1, zoneId: 2 }),
    /solo se cambia/,
  );
  role = 'Colaborador';
  failLocation = true;
  const previousRollbacks = rollbacks;
  await assert.rejects(movementModel.createMovement(7, input), /Location write failed/);
  assert.equal(rollbacks, previousRollbacks + 1);
  assert.equal(commits, 1, 'No confirmar el historial si falla la ubicación');
});
console.log(
  'PASS: movimiento y ubicación atómicos, rol, origen concurrente, zona ajena, capacidad, fechas y edición bloqueada.',
);

if (process.argv.includes('--database')) {
  const db = await rawDatabasePool.getConnection();
  try {
    const [candidates] = await db.query<RowDataPacket[]>(`
      SELECT a.id animalId,a.ranch_id ranchId,a.current_zone_id originZoneId,
             ou.user_id userId,z.id destinationZoneId
      FROM animals a JOIN ranches r ON r.id=a.ranch_id AND r.status='ACTIVE'
      JOIN organization_users ou ON ou.organization_id=r.organization_id AND ou.status='ACTIVE'
      JOIN user_roles ur ON ur.organization_user_id=ou.id
      JOIN roles ro ON ro.id=ur.role_id AND ro.name='Colaborador'
      JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=r.id
      JOIN zones z ON z.ranch_id=r.id AND z.status='ACTIVE' AND z.id<>COALESCE(a.current_zone_id,0)
      WHERE a.deleted_at IS NULL AND a.animal_status='ACTIVE'
        AND (z.capacity IS NULL OR z.capacity>(SELECT COUNT(*) FROM animals otherAnimal
          WHERE otherAnimal.current_zone_id=z.id AND otherAnimal.animal_status='ACTIVE' AND otherAnimal.deleted_at IS NULL))
        AND NOT EXISTS(SELECT 1 FROM animal_movements am WHERE am.animal_id=a.id AND am.movement_date>UTC_TIMESTAMP())
      LIMIT 1`);
    assert.ok(candidates[0], 'No hay un animal y colaborador elegibles para la prueba reversible');
    const row = candidates[0];
    await db.beginTransaction();
    await requestTransaction.run(transactionConnection(db), async () => {
      const saved = await movementModel.createMovement(Number(row.userId), {
        ranchId: Number(row.ranchId),
        animalId: Number(row.animalId),
        originZoneId: row.originZoneId == null ? null : Number(row.originZoneId),
        destinationZoneId: Number(row.destinationZoneId),
        date: new Date().toISOString(),
        reason: 'QA reversible — transacción sin confirmar',
      });
      const [records] = await db.query<RowDataPacket[]>(
        `SELECT am.destination_zone_id destinationZoneId,a.current_zone_id currentZoneId
         FROM animal_movements am JOIN animals a ON a.id=am.animal_id WHERE am.id=?`,
        [saved.id],
      );
      assert.equal(Number(records[0].destinationZoneId), Number(row.destinationZoneId));
      assert.equal(Number(records[0].currentZoneId), Number(row.destinationZoneId));
    });
    await db.rollback();
    const [original] = await db.query<RowDataPacket[]>(
      'SELECT current_zone_id FROM animals WHERE id=?',
      [row.animalId],
    );
    assert.equal(original[0].current_zone_id, row.originZoneId);
    console.log(
      'PASS: SQL real de movimiento y ubicación; rollback confirmado, sin cambios persistentes.',
    );
  } finally {
    await db.rollback();
    db.release();
    await rawDatabasePool.end();
  }
}
