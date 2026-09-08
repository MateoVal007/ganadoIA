import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const requireFromBackend = createRequire(new URL('../../backend/package.json', import.meta.url));
requireFromBackend('dotenv/config');
const mysql = requireFromBackend('mysql2/promise');

export function createDatabaseConnection() {
  const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Faltan variables: ${missing.join(', ')}`);

  return mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
    ssl:
      process.env.DB_SSL === 'true'
        ? {
            rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
            ...(process.env.DB_SSL_CA_PATH
              ? { ca: readFileSync(resolve(process.cwd(), process.env.DB_SSL_CA_PATH), 'utf8') }
              : {}),
          }
        : undefined,
  });
}
