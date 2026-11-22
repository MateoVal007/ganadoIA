import assert from 'node:assert/strict';
import type { PoolConnection } from 'mysql2/promise';
import { requestTransaction } from '../src/config/request-transaction.js';
import {
  assertZoneAvailable,
  assertWeighingDate,
} from '../src/models/animal-validation.model.js';
import { recordEditModel } from '../src/models/record-edit.model.js';
import { veterinaryModel } from '../src/models/veterinary.model.js';

let zoneExists = true,
  animalActive = true,
  occupancy = 1;
const capacity = 2;
let vaccineWrites = 0;
let role = 'Veterinario';
const connection = {
  query: async (sql: string) => {
    if (sql.includes('CASE WHEN o.owner_user_id')) return [[{ role, organizationId: 3 }], []];
    if (sql.includes('FROM zones')) return [zoneExists ? [{ id: 2, capacity }] : [], []];
    if (sql.includes('COUNT(*) occupancy')) return [[{ occupancy }], []];
    if (sql.includes('MAX(weighing_date)')) return [[{ latest: '2026-10-13 12:00:55' }], []];
    if (sql.includes('FROM animals'))
      return [animalActive ? [{ id: 9, birthDate: '2022-03-14' }] : [], []];
    if (sql.includes('FROM vaccines')) return [[{ id: 4 }], []];
    throw new Error(`Unexpected query: ${sql}`);
  },
  execute: async (sql: string) => {
    if (sql.includes('INSERT INTO notifications'))
      throw new Error('simulated notification failure');
    if (sql.includes('INSERT INTO vaccinations')) vaccineWrites++;
    return [{ insertId: 11, affectedRows: 1 }, []];
  },
} as unknown as PoolConnection;
await requestTransaction.run(connection, async () => {
  await assertZoneAvailable(1, 2);
  occupancy = capacity;
  await assert.rejects(assertZoneAvailable(1, 2), /capacidad/);
  occupancy = 1;
  zoneExists = false;
  await assert.rejects(assertZoneAvailable(1, 2), /no pertenece/);
  zoneExists = true;
  await assertWeighingDate(1, 9, '2026-10-13T12:00:00Z');
  await assert.rejects(assertWeighingDate(1, 9, '2026-10-12T12:00:00Z'), /último registrado/);
  await assert.rejects(assertWeighingDate(1, 9, '2020-01-01T12:00:00Z'), /nacimiento/);
  animalActive = false;
  await assert.rejects(assertWeighingDate(1, 9, '2026-10-13T12:00:00Z'), /no está activo/);
  role = 'Propietario';
  await assert.rejects(
    recordEditModel.updateRecord(7, 'animals', 9, { ranchId: 1 }),
    /no está activo/,
  );
  role = 'Veterinario';
  animalActive = true;
  const originalLog = console.error;
  console.error = () => {};
  try {
    const result = await veterinaryModel.createVaccination(7, {
      ranchId: 1,
      animalId: 9,
      vaccineName: 'QA vaccine',
      applicationDate: '2026-10-13T12:00:00Z',
      dose: 2,
    });
    assert.equal(result.id, 11);
    assert.equal(
      vaccineWrites,
      1,
      'La notificación fallida no debe convertir una escritura exitosa en error',
    );
  } finally {
    console.error = originalLog;
  }
});
console.log(
  'PASS: capacidad, zona ajena, fechas, animal inactivo y error de notificación sin falso fallo de registro.',
);
