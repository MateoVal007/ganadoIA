import assert from 'node:assert/strict';
import { URL } from 'node:url';
import console from 'node:console';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';
import { compileFunction } from 'node:vm';

const sqlite = new DatabaseSync(':memory:');
const adapter = {
  execAsync: async (sql) => sqlite.exec(sql),
  getAllAsync: async (sql, ...values) => sqlite.prepare(sql).all(...values),
  getFirstAsync: async (sql, ...values) => sqlite.prepare(sql).get(...values) ?? null,
  runAsync: async (sql, ...values) => {
    const result = sqlite.prepare(sql).run(...values);
    return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
  },
};
async function load(path, imports = {}) {
  const source = await readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  compileFunction(output.outputText, ['require', 'exports', 'module'], { filename: path })(
    (name) => {
      if (!(name in imports)) throw new Error(`Unexpected test import: ${name}`);
      return imports[name];
    },
    module.exports,
    module,
  );
  return module.exports;
}
// Emula una instalación anterior: la migración debe conservar los cambios pendientes.
sqlite.exec(`CREATE TABLE outbox(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,method TEXT,path TEXT,body TEXT,label TEXT,created_at INTEGER,status TEXT DEFAULT 'PENDING',error TEXT);
INSERT INTO outbox(user_id,method,path,body,label,created_at) VALUES(7,'PUT','/owner/weights/5','{}','Legacy',1);`);
const { offlineDb } = await load('services/offline/database.ts', {
  'expo-sqlite': { openDatabaseAsync: async () => adapter },
});
const legacy = (await offlineDb.outbox(7))[0];
assert.match(legacy.operationKey, /^[a-f0-9]{32}$/);
assert.equal((await offlineDb.outbox(7))[0].operationKey, legacy.operationKey);
await offlineDb.remove(legacy.id);
const change = {
  userId: 7,
  method: 'PUT',
  path: '/owner/weights/5',
  body: { ranchId: 2, weight: 300, date: '2026-10-13T12:00:00Z' },
  label: 'Pesaje',
  operationKey: await offlineDb.newOperationKey(),
};
const first = await offlineDb.enqueue(change);
assert.equal(await offlineDb.enqueue(change), first);
assert.equal((await offlineDb.outbox(7)).length, 1);
const overlay = await load('services/offline/overlay.ts');
const { queueLabel } = await load('services/offline/rules.ts');
assert.equal(queueLabel('POST', '/owner/movements', {}), 'Movimiento de vacas');
const snapshot = {
  context: { ranchId: 2 },
  animals: [{ id: 9, code: '0001', weight: 200 }],
  weights: [{ id: 5, animalId: 9, code: '0001', weight: 200 }],
};
const pending = await offlineDb.outbox(7);
const shown = overlay.applyPendingChanges(snapshot, pending, 7);
assert.equal(shown.weights.length, 2);
assert.equal(shown.weights[1].weight, 200);
assert.equal(shown.animals[0].weight, 300);
assert.equal(snapshot.weights.length, 1);
const movementSnapshot = {
  context: { ranchId: 2 },
  animals: [{ id: 9, code: '0001', earTag: 'H001', breed: 'Angus', zoneId: 1, zone: 'Origen' }],
  zones: [
    { id: 1, name: 'Origen', occupancy: 1 },
    { id: 2, name: 'Destino', occupancy: 0 },
  ],
  movements: [],
};
const moved = overlay.applyPendingChanges(
  movementSnapshot,
  [
    {
      id: 88,
      method: 'POST',
      path: '/owner/movements',
      body: {
        ranchId: 2,
        animalId: 9,
        originZoneId: 1,
        destinationZoneId: 2,
        date: '2026-10-13T12:00:00Z',
        reason: 'Pastoreo',
      },
    },
  ],
  7,
);
assert.equal(moved.movements.length, 1);
assert.equal(moved.movements[0].origin, 'Origen');
assert.equal(moved.animals[0].zoneId, 2);
assert.equal(moved.zones[0].occupancy, 0);
assert.equal(moved.zones[1].occupancy, 1);
assert.equal(movementSnapshot.animals[0].zoneId, 1, 'No modificar la copia base del servidor');

class ApiError extends Error {
  constructor(status, message, issues, code) {
    super(message);
    this.status = status;
    this.issues = issues;
    this.code = code;
  }
}
const NETWORK_ERROR = 'NETWORK_ERROR';
const state = { userId: 7, mode: 'offline', synced: 0, progress: null };
const offlineStore = {
  get: () => state,
  setSync: (value) => {
    state.progress = value;
  },
  setMode: async (mode) => {
    state.mode = mode;
  },
  markSynced: async () => {
    state.synced++;
  },
  refreshCounts: async () => {},
  bump: () => {},
};
const receipts = new Set();
let writes = 0,
  attempts = 0,
  loseResponse = true,
  failRefresh = false;
const serverRequest = async (path, options = {}) => {
  if (path === '/health') return {};
  if (path.startsWith('/owner/data')) {
    if (failRefresh) throw new ApiError(0, 'offline', undefined, NETWORK_ERROR);
    return snapshot;
  }
  attempts++;
  assert.ok(options.operationKey);
  if (!receipts.has(options.operationKey)) {
    receipts.add(options.operationKey);
    writes++;
  }
  if (loseResponse) {
    loseResponse = false;
    throw new ApiError(0, 'lost response', undefined, NETWORK_ERROR);
  }
  return { id: 10 };
};
const http = { ApiError, NETWORK_ERROR, serverRequest };
const store = { offlineStore, userIdFromToken: () => 7 };
const sync = await load('services/offline/sync.ts', {
  '../api/http': http,
  './database': { offlineDb },
  './store': store,
});
assert.equal((await sync.synchronize('token', [2])).ok, false);
assert.equal(
  (await offlineDb.outbox(7)).length,
  1,
  'Una respuesta perdida no debe borrar el cambio',
);
const results = await Promise.all([
  sync.synchronize('token', [2]),
  sync.synchronize('token', [2]),
  sync.synchronize('token', [2]),
]);
assert.equal(
  results.every((result) => result.ok),
  true,
);
assert.equal(writes, 1);
assert.equal(attempts, 2, 'Sincronizaciones simultáneas deben compartir la ejecución');
assert.equal((await offlineDb.outbox(7)).length, 0);
failRefresh = true;
const syncedBefore = state.synced;
assert.equal((await sync.synchronize('token', [2])).ok, false);
assert.equal(
  state.synced,
  syncedBefore,
  'No debe anunciar datos actualizados si falló la descarga',
);
failRefresh = false;
state.mode = 'online';
loseResponse = true;
const rules = await load('services/offline/rules.ts');
const client = await load('services/api/client.ts', {
  './http': http,
  '../offline/database': { offlineDb },
  '../offline/overlay': overlay,
  '../offline/rules': rules,
  '../offline/store': store,
  '../../../../backend/src/validators/owner-write':
    await import('../../backend/src/validators/owner-write.ts'),
});
state.mode = 'offline';
await assert.rejects(
  client.apiRequest('/owner/weights/5', {
    method: 'PUT',
    token: 'token',
    body: { ...change.body, weight: 0.001 },
  }),
  (error) => error.status === 400,
);
assert.equal((await offlineDb.outbox(7)).length, 0);
state.mode = 'online';
const saved = await client.apiRequest('/owner/weights/5', {
  method: 'PUT',
  token: 'token',
  body: change.body,
});
assert.equal(saved.offline, true);
assert.equal(state.mode, 'offline');
assert.equal((await offlineDb.outbox(7)).length, 1);
await sync.synchronize('token', [2]);
assert.equal(
  writes,
  2,
  'Pasar automáticamente a offline debe conservar la clave del envío original',
);
sqlite.close();
console.log(
  'PASS: migración SQLite, claves persistentes, historial, pérdida de respuesta, sincronización concurrente y offline automático.',
);
