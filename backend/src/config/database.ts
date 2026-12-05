import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';
import { requestTransaction } from './request-transaction.js';

const projectRoot = fileURLToPath(new URL('../../../', import.meta.url));
const ssl = env.DB_SSL
  ? {
      rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
      // DB_SSL_CA admite el certificado PEM pegado como variable (útil en Render, sin archivo).
      ca: env.DB_SSL_CA
        ? env.DB_SSL_CA.replace(/\\n/g, '\n')
        : env.DB_SSL_CA_PATH
          ? readFileSync(resolve(projectRoot, env.DB_SSL_CA_PATH), 'utf8')
          : undefined,
    }
  : undefined;

export const rawDatabasePool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  ssl,
  waitForConnections: true,
  connectionLimit: env.DB_POOL_LIMIT,
  // Libera conexiones ociosas y mantiene vivas las activas: evita errores por conexiones que el
  // servidor gestionado (Aiven) cierra tras un tiempo sin uso.
  maxIdle: env.DB_POOL_LIMIT,
  idleTimeout: 60_000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
  connectTimeout: 10_000,
  // Las columnas DATE (nacimiento, vacunas, tratamientos…) son días del calendario, sin hora.
  // Como texto "AAAA-MM-DD" no se corren un día al convertirlas entre zonas horarias.
  dateStrings: ['DATE'],
});

// Errores de una conexión que el servidor (o la red) cerró: el pool la descarta y abre otra.
const CONNECTION_ERRORS = new Set(['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT']);
const sqlText = (statement: unknown) =>
  typeof statement === 'string'
    ? statement
    : String((statement as { sql?: unknown } | null)?.sql ?? '');
/** Solo las lecturas se reintentan: repetir una escritura podría guardarla dos veces. */
const isRead = (statement: unknown) =>
  /^\s*SELECT\b/i.test(sqlText(statement)) && !/GET_LOCK|RELEASE_LOCK/i.test(sqlText(statement));
const isConnectionError = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  CONNECTION_ERRORS.has(String(error.code));

const retryReadOnce =
  <T extends (...args: never[]) => Promise<unknown>>(run: T) =>
  async (...args: Parameters<T>) => {
    try {
      return await run(...args);
    } catch (error) {
      if (!isRead(args[0]) || !isConnectionError(error)) throw error;
      return run(...args);
    }
  };

export const databasePool = new Proxy(rawDatabasePool, {
  get(target, property) {
    const connection = requestTransaction.getStore();
    if (connection && property === 'getConnection') return async () => connection;
    if (connection && (property === 'query' || property === 'execute'))
      return connection[property].bind(connection);
    const value = Reflect.get(target, property);
    if (property === 'query' || property === 'execute')
      return retryReadOnce((value as (...args: never[]) => Promise<unknown>).bind(target));
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
