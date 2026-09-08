import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createDatabaseConnection } from './database-client.mjs';

const schemaPath = process.env.DATABASE_SCHEMA_PATH;
if (!schemaPath) throw new Error('Define DATABASE_SCHEMA_PATH con la ruta del archivo SQL.');

const rawSql = await readFile(resolve(schemaPath), 'utf8');
const sql = rawSql
  .replace(/^CREATE DATABASE[^;]+;\s*/im, '')
  .replace(/^USE\s+`?[^`;]+`?;\s*/im, '')
  .replace(/^SET @MYSQLDUMP_TEMP_LOG_BIN[^;]+;\s*/gim, '')
  .replace(/^SET @@SESSION\.SQL_LOG_BIN[^;]+;\s*/gim, '')
  .replace(/^SET @@GLOBAL\.GTID_PURGED[\s\S]*?;\s*/im, '')
  .replace(/^LOCK TABLES[^;]+;\s*/gim, '')
  .replace(/^UNLOCK TABLES;\s*/gim, '');

const connection = await createDatabaseConnection();
try {
  await connection.query(sql);
  console.log('Esquema importado correctamente.');
} finally {
  await connection.end();
}
