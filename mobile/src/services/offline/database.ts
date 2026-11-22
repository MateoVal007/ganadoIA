import type { OutboxItem } from '../../models/offline.model';
export type { OutboxItem } from '../../models/offline.model';
import * as SQLite from 'expo-sqlite';

/**
 * Base de datos local del teléfono (SQLite):
 * - cache: última respuesta del servidor para cada consulta, por usuario.
 * - outbox: cambios hechos sin conexión, en orden, esperando subirse al servidor.
 * - settings: preferencias como el modo sin conexión.
 */
type OutboxRow = Omit<OutboxItem, 'body'> & { body: string | null };

let database: Promise<SQLite.SQLiteDatabase> | null = null;

function db() {
  database ??= (async () => {
    const instance = await SQLite.openDatabaseAsync('ganadoia-offline.db');
    await instance.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS cache (
        user_id INTEGER NOT NULL,
        key TEXT NOT NULL,
        body TEXT NOT NULL,
        saved_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, key)
      );
      CREATE TABLE IF NOT EXISTS outbox (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        method TEXT NOT NULL,
        path TEXT NOT NULL,
        body TEXT,
        label TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING',
        error TEXT
      );
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    // Las copias anteriores incluían datos que ahora se filtran por rol. Se renuevan una vez;
    // la cola de trabajo de campo es independiente y conserva todos los cambios pendientes.
    await instance.execAsync(`
      BEGIN;
      DELETE FROM cache WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key='role_scoped_cache_v1');
      DELETE FROM settings WHERE (key LIKE 'mode:%' OR key LIKE 'lastSync:%')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key='role_scoped_cache_v1');
      INSERT OR IGNORE INTO settings(key,value) VALUES ('role_scoped_cache_v1','1');
      COMMIT;
    `);
    const columns = await instance.getAllAsync<{ name: string }>('PRAGMA table_info(outbox)');
    if (!columns.some((column) => column.name === 'operation_key'))
      await instance.execAsync('ALTER TABLE outbox ADD COLUMN operation_key TEXT');
    await instance.execAsync(
      'UPDATE outbox SET operation_key=lower(hex(randomblob(16))) WHERE operation_key IS NULL',
    );
    await instance.execAsync(
      'CREATE UNIQUE INDEX IF NOT EXISTS outbox_operation ON outbox(user_id,operation_key)',
    );
    return instance;
  })();
  return database;
}

const parse = (row: OutboxRow): OutboxItem => ({
  ...row,
  body: row.body ? (JSON.parse(row.body) as unknown) : undefined,
});

export const offlineDb = {
  async newOperationKey() {
    const result = await (
      await db()
    ).getFirstAsync<{ key: string }>('SELECT lower(hex(randomblob(16))) key');
    if (!result) throw new Error('No se pudo identificar el cambio local.');
    return result.key;
  },
  async readCache<T>(userId: number, key: string) {
    const row = await (
      await db()
    ).getFirstAsync<{ body: string; saved_at: number }>(
      'SELECT body,saved_at FROM cache WHERE user_id=? AND key=?',
      userId,
      key,
    );
    return row ? { data: JSON.parse(row.body) as T, savedAt: row.saved_at } : null;
  },
  async writeCache(userId: number, key: string, data: unknown) {
    await (
      await db()
    ).runAsync(
      'INSERT OR REPLACE INTO cache (user_id,key,body,saved_at) VALUES (?,?,?,?)',
      userId,
      key,
      JSON.stringify(data),
      Date.now(),
    );
  },
  async clearCache(userId: number) {
    const instance = await db();
    await instance.runAsync('DELETE FROM cache WHERE user_id=?', userId);
    await instance.runAsync(
      'DELETE FROM settings WHERE key IN (?, ?)',
      `mode:${userId}`,
      `lastSync:${userId}`,
    );
  },
  async enqueue(
    item: Omit<OutboxItem, 'id' | 'createdAt' | 'status' | 'error' | 'operationKey'> & {
      operationKey?: string;
    },
  ) {
    const result = await (
      await db()
    ).runAsync(
      'INSERT OR IGNORE INTO outbox (user_id,method,path,body,label,created_at,operation_key) VALUES (?,?,?,?,?,?,COALESCE(?,lower(hex(randomblob(16)))))',
      item.userId,
      item.method,
      item.path,
      item.body === undefined ? null : JSON.stringify(item.body),
      item.label,
      Date.now(),
      item.operationKey ?? null,
    );
    if (result.changes) return result.lastInsertRowId;
    const existing = await (
      await db()
    ).getFirstAsync<{ id: number }>(
      'SELECT id FROM outbox WHERE user_id=? AND operation_key=?',
      item.userId,
      item.operationKey ?? '',
    );
    if (!existing) throw new Error('No se pudo guardar el cambio local.');
    return existing.id;
  },
  async outbox(userId: number, status?: OutboxItem['status']) {
    const rows = await (
      await db()
    ).getAllAsync<OutboxRow>(
      `SELECT id,user_id userId,method,path,body,label,created_at createdAt,status,error,operation_key operationKey
       FROM outbox WHERE user_id=? ${status ? 'AND status=?' : ''} ORDER BY id`,
      ...(status ? [userId, status] : [userId]),
    );
    return rows.map(parse);
  },
  async remove(id: number) {
    await (await db()).runAsync('DELETE FROM outbox WHERE id=?', id);
  },
  async markFailed(id: number, error: string) {
    await (await db()).runAsync("UPDATE outbox SET status='FAILED',error=? WHERE id=?", error, id);
  },
  async retryFailed(userId: number) {
    await (
      await db()
    ).runAsync(
      "UPDATE outbox SET status='PENDING',error=NULL WHERE user_id=? AND status='FAILED'",
      userId,
    );
  },
  async discardFailed(userId: number) {
    await (await db()).runAsync("DELETE FROM outbox WHERE user_id=? AND status='FAILED'", userId);
  },
  async getSetting(key: string) {
    const row = await (
      await db()
    ).getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key=?', key);
    return row?.value ?? null;
  },
  async setSetting(key: string, value: string) {
    await (
      await db()
    ).runAsync('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)', key, value);
  },
};
