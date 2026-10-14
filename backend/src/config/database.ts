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
      ca: env.DB_SSL_CA_PATH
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
  connectionLimit: 10,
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
