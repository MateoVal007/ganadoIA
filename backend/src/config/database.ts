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
});

export const databasePool = new Proxy(rawDatabasePool, {
  get(target, property) {
    const connection = requestTransaction.getStore();
    if (connection && property === 'getConnection') return async () => connection;
    if (connection && (property === 'query' || property === 'execute'))
      return connection[property].bind(connection);
    const value = Reflect.get(target, property);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
