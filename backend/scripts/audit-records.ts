import type { RowDataPacket } from 'mysql2';
import { rawDatabasePool } from '../src/config/database.js';
import locations from '../../shared/ranch-locations.json' with { type: 'json' };

// Devuelve los identificadores para que un responsable pueda contrastarlos con el registro original.
const checks = {
  'Caravanas de animales activos': `SELECT id FROM animals WHERE deleted_at IS NULL AND animal_status='ACTIVE'
    AND (ear_tag IS NULL OR CHAR_LENGTH(ear_tag) NOT BETWEEN 2 AND 20 OR UPPER(ear_tag) NOT REGEXP '^[A-Z0-9]+([/-][A-Z0-9]+)*$' OR ear_tag NOT REGEXP '[0-9]')`,
  'Nacimiento fuera del intervalo permitido': `SELECT id FROM animals WHERE deleted_at IS NULL AND animal_status='ACTIVE'
    AND (birth_date>UTC_DATE() OR birth_date<DATE_SUB(UTC_DATE(),INTERVAL 20 YEAR))`,
  'Animales activos con zona incompatible': `SELECT a.id FROM animals a LEFT JOIN zones z ON z.id=a.current_zone_id
    WHERE a.deleted_at IS NULL AND a.animal_status='ACTIVE' AND a.current_zone_id IS NOT NULL
    AND (z.id IS NULL OR z.ranch_id<>a.ranch_id OR z.status<>'ACTIVE')`,
  'Zonas por encima de su capacidad': `SELECT z.id FROM zones z JOIN animals a ON a.current_zone_id=z.id
    WHERE a.deleted_at IS NULL AND a.animal_status='ACTIVE' AND z.capacity IS NOT NULL
    GROUP BY z.id,z.capacity HAVING COUNT(*)>z.capacity`,
  'Pesajes fuera de 10–2000 kg':
    'SELECT id FROM animal_weights WHERE weight_kg<10 OR weight_kg>2000',
  'Pesajes anteriores al nacimiento':
    'SELECT w.id FROM animal_weights w JOIN animals a ON a.id=w.animal_id WHERE DATE(w.weighing_date)<a.birth_date',
  'Vacunas anteriores al nacimiento':
    'SELECT v.id FROM vaccinations v JOIN animals a ON a.id=v.animal_id WHERE DATE(v.application_date)<a.birth_date',
  'Tratamientos anteriores al nacimiento':
    'SELECT t.id FROM treatments t JOIN animals a ON a.id=t.animal_id WHERE t.start_date<a.birth_date',
  'Movimientos financieros con monto cero o negativo':
    'SELECT id FROM financial_transactions WHERE amount<=0',
  'Lotes con cantidad negativa': 'SELECT id FROM inventory_batches WHERE quantity<0',
  'Ranchos con superficie inválida':
    'SELECT id FROM ranches WHERE deleted_at IS NULL AND (surface_hectares<=0 OR surface_hectares>1000000)',
};
const db = await rawDatabasePool.getConnection();
try {
  await db.query('SET SESSION MAX_EXECUTION_TIME=8000');
  await db.query('START TRANSACTION READ ONLY');
  for (const [label, sql] of Object.entries(checks)) {
    const [rows] = await db.query<RowDataPacket[]>(sql);
    console.log(label, rows.length, rows.map((row) => row.id).join(', '));
  }
  const [ranches] = await db.query<RowDataPacket[]>(
    "SELECT id,country,department,city FROM ranches WHERE deleted_at IS NULL AND status='ACTIVE'",
  );
  const catalog: Record<string, Record<string, readonly string[]>> = locations;
  const missing = ranches.filter(
    (ranch) =>
      !Object.hasOwn(catalog, ranch.country) ||
      !Object.hasOwn(catalog[ranch.country]!, ranch.department) ||
      !catalog[ranch.country]![ranch.department]!.includes(ranch.city),
  );
  console.log(
    'Ranchos con ubicación fuera del catálogo',
    missing.length,
    missing.map((row) => row.id).join(', '),
  );
} finally {
  await db.rollback();
  db.destroy();
  await rawDatabasePool.end();
}
