import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { utils, write } from 'xlsx';
import { onboardingSchema } from '../src/validators/auth.schemas.js';
import { invitationSchema } from '../src/validators/owner-dashboard.schemas.js';
import { signSessionToken } from '../src/services/access-token.js';
import { authRepository } from '../src/models/auth.model.js';
import { databasePool } from '../src/config/database.js';
import type { PoolConnection } from 'mysql2/promise';
import { validateOnboardingProfile } from '../../frontend/src/utils/onboarding-profile.ts';
import { importOnboardingAnimals } from '../../frontend/src/utils/onboarding-import.ts';

const profile = { firstName: 'Johnny', lastName: 'Suarez', phone: '+59171234567' };
const draft = {
  profile,
  organizationName: 'Ganadera QA',
  ranchName: 'Rancho QA',
  country: 'Bolivia',
  department: 'Cochabamba',
  city: 'Cochabamba',
  surface: '120',
  taxId: '',
  productionType: 'Engorde',
  zones: [{ id: randomUUID(), name: 'Corral Norte', zoneType: 'CORRAL', capacity: 2 }],
  animals: [],
  collaborators: [],
};
const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};

test('CFG-03/04: perfil válido y cada campo obligatorio vacío, en cliente y servidor', () => {
  assert.ok(onboardingSchema.safeParse(draft).success);
  assert.ok(
    Object.values(validateOnboardingProfile(form(profile), 'Bolivia')).every((value) => !value),
  );
  for (const key of Object.keys(profile)) {
    const incomplete = { ...profile, [key]: '' };
    assert.ok(validateOnboardingProfile(form(incomplete), 'Bolivia')[key], key);
    assert.equal(onboardingSchema.safeParse({ ...draft, profile: incomplete }).success, false, key);
  }
  for (const phone of ['+59111234567', '+541234567890', '+59177777777', '+5917123456']) {
    assert.ok(validateOnboardingProfile(form({ ...profile, phone }), 'Bolivia').phone);
    assert.equal(
      onboardingSchema.safeParse({ ...draft, profile: { ...profile, phone } }).success,
      false,
    );
  }
});

test('CFG-03: un teléfono de otra cuenta bloquea el guardado antes de crear el rancho', async (context) => {
  let released = false;
  const queries: string[] = [];
  const connection = {
    query: async (sql: string) => {
      queries.push(sql);
      if (sql.includes('GET_LOCK')) return [[{ acquired: 1 }]];
      if (sql.includes('SELECT id,phone')) return [[{ id: 88, phone: '71234567' }]];
      if (sql.includes('RELEASE_LOCK')) return [[{ released: 1 }]];
      throw new Error('No debe escribir datos de una configuración con teléfono repetido.');
    },
    release: () => {
      released = true;
    },
  } as unknown as PoolConnection;
  context.mock.method(databasePool, 'getConnection', async () => connection);
  await assert.rejects(authRepository.saveOnboarding(99, onboardingSchema.parse(draft)), {
    message: 'Ya existe una cuenta con ese teléfono.',
  });
  assert.ok(released);
  assert.ok(queries.some((sql) => sql.includes('RELEASE_LOCK')));
});

const excel = (rows: Record<string, unknown>[]) => {
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.json_to_sheet(rows), 'Ganado');
  return new Uint8Array(write(book, { type: 'buffer', bookType: 'xlsx' }));
};
const row = {
  Caravana: 'QA-001',
  Sexo: 'Hembra',
  Raza: 'Brahman',
  FechaNacimiento: '2025-01-15',
  PesoInicial: 350,
  Zona: 'Corral Norte',
  ValorEstimado: 1200,
};

test('CFG-08: importa dos animales, conserva UUID de zona y pasa la validación de persistencia', () => {
  const animals = importOnboardingAnimals(
    'ganado.xlsx',
    excel([row, { ...row, Caravana: 'QA-002', Sexo: 'Macho' }]),
    draft,
  );
  assert.equal(animals.length, 2);
  assert.deepEqual(
    animals.map((a) => a.sex),
    ['Hembra', 'Macho'],
  );
  assert.equal(animals[0].zoneEntryId, draft.zones[0].id);
  assert.equal(animals[0].initialWeight, 350);
  assert.equal(animals[0].estimatedValue, 1200);
  assert.ok(onboardingSchema.safeParse({ ...draft, animals }).success);
});

test('CFG-08: un duplicado, una fila inválida o exceso de capacidad rechaza todo el lote', () => {
  const bytes = excel([row]);
  const animals = importOnboardingAnimals('ganado.xlsx', bytes, draft);
  assert.throws(
    () => importOnboardingAnimals('ganado.xlsx', bytes, { ...draft, animals }),
    /caravana/i,
  );
  assert.throws(
    () =>
      importOnboardingAnimals(
        'ganado.xlsx',
        excel([row, { ...row, Caravana: 'QA-002', PesoInicial: 1 }]),
        draft,
      ),
    /PesoInicial/,
  );
  assert.throws(
    () =>
      importOnboardingAnimals('ganado.xlsx', excel([row, { ...row, Caravana: 'QA-002' }]), {
        ...draft,
        zones: [{ ...draft.zones[0], capacity: 1 }],
      }),
    /capacidad/,
  );
  assert.equal(draft.animals.length, 0);
  assert.equal(animals.length, 1);
});

test('COL-04: no acepta invitaciones sin un rol explícito', () => {
  assert.equal(invitationSchema.safeParse({ email: 'qa@example.com', role: '' }).success, false);
  assert.equal(invitationSchema.safeParse({ email: 'qa@example.com' }).success, false);
  assert.ok(
    invitationSchema.safeParse({ email: 'qa@example.com', role: 'FIELD_COLLABORATOR' }).success,
  );
});

test('AUT-14: JWT corto vence de verdad y no extiende una política más restrictiva', () => {
  const secret = 'test-only-secret-for-expiration-regression';
  const options = { subject: '99', jwtid: randomUUID(), expiresIn: '365d' as const };
  const token = signSessionToken({ purpose: 'access' }, secret, options, 120);
  const claims = jwt.decode(token) as jwt.JwtPayload;
  assert.equal(claims.exp! - claims.iat!, 120);
  assert.equal(claims.sub, '99');
  assert.equal(claims.jti, options.jwtid);
  assert.doesNotThrow(() => jwt.verify(token, secret, { clockTimestamp: claims.exp! - 1 }));
  assert.throws(() => jwt.verify(token, secret, { clockTimestamp: claims.exp! }), /jwt expired/);
  const normal = jwt.decode(signSessionToken({}, secret, options)) as jwt.JwtPayload;
  assert.equal(normal.exp! - normal.iat!, 365 * 86400);
  const stricter = jwt.decode(
    signSessionToken({}, secret, { ...options, expiresIn: '30s' }, 120),
  ) as jwt.JwtPayload;
  assert.equal(stricter.exp! - stricter.iat!, 30);
});
