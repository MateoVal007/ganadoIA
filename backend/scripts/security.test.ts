import { utils, write } from 'xlsx';
import { readCattleWorkbook } from '../../shared/cattle-workbook.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import type { PoolConnection } from 'mysql2/promise';
import { createApp } from '../src/app.js';
import { requestTransaction } from '../src/config/request-transaction.js';
import { authRepository } from '../src/models/auth.model.js';
import { ownerDashboardRepository } from '../src/models/owner-dashboard.model.js';
import { feedingConsumptionModel } from '../src/models/feeding-consumption.model.js';
import { recordEditModel } from '../src/models/record-edit.model.js';
import { veterinaryModel } from '../src/models/veterinary.model.js';
import { passwordVersion, sessionHash, sessionService } from '../src/services/session.service.js';
import { onboardingSchema, password } from '../src/validators/auth.schemas.js';
import {
  animalSchema,
  financeSchema,
  inventorySchema,
  treatmentSchema,
  vaccinationSchema,
  ranchId,
} from '../src/validators/owner-dashboard.schemas.js';

test('el primer rancho valida ubicación, capacidades, referencias y duplicados del lote', () => {
  const zone = { id: randomUUID(), name: 'Corral Norte', zoneType: 'CORRAL', capacity: 1 };
  const animal = { earTag: 'h-01', breed: 'Angus', sex: 'Hembra', zoneEntryId: zone.id };
  const input = {
    organizationName: 'Ganadera Sur',
    ranchName: 'Rancho Sur',
    country: 'Bolivia',
    department: 'Beni',
    city: 'Guayaramerín',
    productionType: 'Cría',
    zones: [zone],
    animals: [animal],
    collaborators: [],
  };
  assert.equal(onboardingSchema.parse(input).animals[0]?.earTag, 'H-01');
  for (const changes of [
    { city: 'Otra ciudad' },
    { productionType: '123' },
    { zones: [zone, { ...zone, id: randomUUID() }] },
    { animals: [{ ...animal, zoneEntryId: randomUUID() }] },
    { animals: [animal, { ...animal, earTag: 'H-02' }] },
    { animals: [animal, { ...animal, zoneEntryId: undefined }] },
  ])
    assert.equal(onboardingSchema.safeParse({ ...input, ...changes }).success, false);
});

test('pesos, cantidades, montos, identificadores y fechas usan reglas de negocio', () => {
  const cow = { earTag: 'x-04', sex: 'MALE', breed: 'Angus', initialWeight: 10 };
  assert.equal(animalSchema.parse(cow).earTag, 'X-04');
  for (const invalid of [
    { earTag: 'SoloLetras' },
    { breed: '000' },
    { initialWeight: 9.9 },
    { initialWeight: 300.001 },
  ])
    assert.equal(animalSchema.safeParse({ ...cow, ...invalid }).success, false);
  const transaction = {
    ranchId: 1,
    type: 'INCOME',
    category: 'Venta',
    amount: 30.55,
    currency: 'BOB',
    date: '2024-02-29T12:00:00Z',
  };
  assert.ok(financeSchema.safeParse(transaction).success);
  for (const invalid of [
    { amount: 0.001 },
    { date: '2099-01-01T12:00:00Z' },
    { date: '2023-02-29T12:00:00Z' },
  ])
    assert.equal(financeSchema.safeParse({ ...transaction, ...invalid }).success, false);
  const item = {
    ranchId: 1,
    code: 'ALI-1',
    name: 'Maíz',
    category: 'FOOD',
    unit: 'kg',
    quantity: 0.001,
  };
  assert.ok(inventorySchema.safeParse(item).success);
  assert.equal(inventorySchema.safeParse({ ...item, quantity: 0.0001 }).success, false);
  assert.equal(
    vaccinationSchema.safeParse({
      ranchId: 1,
      animalId: 2,
      vaccineName: 'Vacuna',
      dose: 1.001,
      applicationDate: transaction.date,
    }).success,
    false,
  );
  const treatment = {
    ranchId: 1,
    animalId: 2,
    treatmentNames: ['Control'],
    status: 'PLANNED',
    startDate: '2099-02-01',
  };
  assert.ok(treatmentSchema.safeParse(treatment).success);
  assert.equal(treatmentSchema.safeParse({ ...treatment, status: 'ACTIVE' }).success, false);
  assert.equal(
    treatmentSchema.safeParse({ ...treatment, treatmentNames: ['Control', 'control'] }).success,
    false,
  );
  for (const id of [true, [1], '', '1.5', 0, -1])
    assert.equal(ranchId.safeParse(id).success, false);
  assert.equal(ranchId.parse('42'), 42);
  assert.equal(password.safeParse('A1a' + 'á'.repeat(35)).success, false);
});

test('la sesión exige primer acceso completo, cuenta activa y credenciales vigentes', async (t) => {
  const state = {
    active: true,
    ready: false,
    passwordHash: 'credencial-de-prueba',
    revoked: false,
    changedAt: 100,
    keepHash: null as string | null,
  };
  t.mock.method(authRepository, 'sessionState', async () => state);
  const current = passwordVersion(state.passwordHash);
  const access = (version: string | undefined, first = false) =>
    sessionService.assertAccess(7, 'sesion-de-prueba', 100, version, first);
  await access(current, true);
  await assert.rejects(access(current), /correo/);
  state.ready = true;
  await access(current);
  await assert.rejects(access(undefined), /sesión/);
  await assert.rejects(access('versión-anterior'), /sesión/);
  state.keepHash = sessionHash('sesion-de-prueba');
  await access('versión-anterior');
  state.revoked = true;
  await assert.rejects(access(current, true), /sesión/);
  state.revoked = false;
  state.active = false;
  await assert.rejects(access(current, true), /sesión/);
});

test('el panel filtra movimientos financieros y el directorio según el rol en ese rancho', async (t) => {
  let role = 'Colaborador';
  t.mock.method(feedingConsumptionModel, 'processDue', async () => []);
  const connection = {
    query: async (sql: string) => {
      if (sql.includes('JOIN users owner')) return [[{ organizationId: 1, ranchId: 2 }]];
      if (sql.includes('END role') && sql.includes('FROM ranches r'))
        return [[{ organizationId: 1, ranchId: 2, role }]];
      if (
        sql.includes('FROM financial_transactions') ||
        sql.includes('u.profile_image_data profileImageData')
      )
        return [[{ id: 9 }]];
      return [[]];
    },
  } as unknown as PoolConnection;
  await requestTransaction.run(connection, async () => {
    for (role of ['Propietario', 'Co-Propietario', 'Socio', 'Veterinario', 'Colaborador']) {
      const data = await ownerDashboardRepository.data(7, 2);
      assert.equal(
        data.finances.length,
        ['Propietario', 'Co-Propietario', 'Socio'].includes(role) ? 1 : 0,
      );
      assert.equal(
        data.collaborators.length,
        ['Propietario', 'Co-Propietario'].includes(role) ? 1 : 0,
      );
    }
  });
});

test('una atención anterior al nacimiento se rechaza antes de escribir', async () => {
  const connection = {
    query: async (sql: string) => {
      if (sql.includes('CASE WHEN')) return [[{ role: 'Veterinario', organizationId: 1 }]];
      if (sql.includes('FROM animals')) return [[{ id: 3, birthDate: '2024-02-02' }]];
      throw new Error('Consulta inesperada');
    },
  } as unknown as PoolConnection;
  await requestTransaction.run(connection, () =>
    assert.rejects(
      veterinaryModel.createVaccination(7, {
        ranchId: 1,
        animalId: 3,
        vaccineName: 'Control',
        dose: 1,
        applicationDate: '2024-02-01T12:00:00Z',
      }),
      /nacimiento/,
    ),
  );
});

test('los ajustes de existencias respetan el total de todos los lotes del rancho', async () => {
  const batches = [
    { id: 21, quantity: 3.125 },
    { id: 20, quantity: 2 },
  ];
  const conn = {
    query: async (sql: string) => {
      if (sql.includes('CASE WHEN')) return [[{ role: 'Colaborador', organizationId: 1 }]];
      if (sql.includes('FROM inventory_batches')) return [batches];
      throw new Error('Consulta inesperada');
    },
    execute: async (sql: string, values: number[]) => {
      if (sql.includes('UPDATE inventory_batches'))
        batches.find((b) => b.id === values[1])!.quantity = values[0]!;
      return [{ affectedRows: 1 }];
    },
  } as unknown as PoolConnection;
  await requestTransaction.run(conn, async () => {
    for (const target of [5.125, 1.25, 8, 0]) {
      await recordEditModel.updateRecord(7, 'inventory', 19, { ranchId: 1, quantity: target });
      assert.equal(
        batches.reduce((total, b) => total + b.quantity, 0),
        target,
      );
    }
  });
});

test('los módulos privados exigen sesión y los errores JSON no reflejan el cuerpo', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const base = `http://127.0.0.1:${address.port}/api`;
    for (const path of [
      '/owner/data',
      '/admin/data',
      '/billing/status',
      '/chat',
      '/support/tickets',
      '/ranch-chat/contacts',
    ]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 401, path);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
    const res = await fetch(base + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"dato":',
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { message: 'El contenido JSON no es válido.' });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

test('el Excel indica la fila de la caravana repetida o del peso incorrecto', () => {
  const row = { Caravana: 'sur-12', Sexo: 'Hembra', Raza: 'Angus', PesoInicial: 280.5 };
  const workbook = (rows: (typeof row)[]) => {
    const book = utils.book_new();
    utils.book_append_sheet(book, utils.json_to_sheet(rows), 'Ganado');
    const bytes = new Uint8Array(write(book, { type: 'array', bookType: 'xlsx' }));
    return readCattleWorkbook('ganado.xlsx', bytes, [], () => '');
  };
  assert.equal(workbook([row])[0]?.earTag, 'SUR-12');
  assert.throws(() => workbook([row, { ...row, Caravana: 'SUR-12' }]), /Fila 3.*repetida/);
  assert.throws(() => workbook([{ ...row, PesoInicial: 0.01 }]), /Fila 2.*PesoInicial/);
});
