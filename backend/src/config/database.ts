import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { env } from './env.js';

const ssl = env.DB_SSL
  ? {
      rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
      ca: env.DB_SSL_CA_PATH ? readFileSync(env.DB_SSL_CA_PATH, 'utf8') : undefined,
    }
  : undefined;

export const databasePool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  ssl,
  waitForConnections: true,
  connectionLimit: 10,
});
