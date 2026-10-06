import * as SQLite from 'expo-sqlite';

/**
 * Base de datos local del teléfono (SQLite):
 * - cache: última respuesta del servidor para cada consulta, por usuario.
 * - outbox: cambios hechos sin conexión, en orden, esperando subirse al servidor.
 * - settings: preferencias como el modo sin conexión.
 */
export type OutboxItem = {
  id: number;
  userId: number;
  method: string;
  path: string;
  body: unknown;
  label: string;
  createdAt: number;
  status: 'PENDING' | 'FAILED';
  error: string | null;
};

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
    return instance;
  })();
  return database;
}

const parse = (row: OutboxRow): OutboxItem => ({
  ...row,
  body: row.body ? (JSON.parse(row.body) as unknown) : undefined,
});

export const offlineDb = {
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
  async enqueue(item: Omit<OutboxItem, 'id' | 'createdAt' | 'status' | 'error'>) {
    const result = await (
      await db()
    ).runAsync(
      'INSERT INTO outbox (user_id,method,path,body,label,created_at) VALUES (?,?,?,?,?,?)',
      item.userId,
      item.method,
      item.path,
      item.body === undefined ? null : JSON.stringify(item.body),
      item.label,
      Date.now(),
    );
    return result.lastInsertRowId;
  },
  async outbox(userId: number, status?: OutboxItem['status']) {
    const rows = await (
      await db()
    ).getAllAsync<OutboxRow>(
      `SELECT id,user_id userId,method,path,body,label,created_at createdAt,status,error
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
