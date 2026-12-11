/**
 * Cuenta de demostración con la suscripción vencida, para revisar la pantalla de pago obligatorio
 * en la web y en la app. Es idempotente: si la cuenta ya existe, solo vuelve a vencer su prueba.
 *
 *   npm run seed:expired-owner --workspace backend
 *
 * Credenciales de prueba (solo para desarrollo):
 *   Correo:     propietario.vencido@ganadoia.test
 *   Contraseña: la de la variable SEED_OWNER_PASSWORD; si no existe, se genera una y se muestra en consola.
 */
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../src/config/database.js';

const EMAIL = 'propietario.vencido@ganadoia.test';
const PASSWORD = process.env.SEED_OWNER_PASSWORD || `Ve${crypto.randomUUID()}`;
// La prueba de 20 días terminó hace 2 días: quedan 28 días antes de eliminar los datos.
const TRIAL_DAYS = 20;
const DAYS_SINCE_EXPIRY = 2;

const one = async (sql: string, values: unknown[] = []) =>
  (await databasePool.query<RowDataPacket[]>(sql, values))[0][0];
const run = async (sql: string, values: unknown[] = []) =>
  (await databasePool.execute<ResultSetHeader>(sql, values))[0];

let user = await one('SELECT id FROM users WHERE email=? LIMIT 1', [EMAIL]);
if (!user) {
  const result = await run(
    `INSERT INTO users (first_name,last_name,email,phone,country,password_hash,must_change_password,
      onboarding_completed,email_verified_at,status)
     VALUES ('Rodrigo','Vargas',?,'+591 70000000','Bolivia',?,0,1,NOW(),'ACTIVE')`,
    [EMAIL, await bcrypt.hash(PASSWORD, 12)],
  );
  user = { id: result.insertId };
}
const userId = Number(user.id);

let organization = await one('SELECT id FROM organizations WHERE owner_user_id=? LIMIT 1', [
  userId,
]);
if (!organization) {
  const result = await run(
    `INSERT INTO organizations (owner_user_id,name,business_name,country,city,status)
     VALUES (?,'Hacienda El Vencido','Hacienda El Vencido','Bolivia','Santa Cruz','ACTIVE')`,
    [userId],
  );
  organization = { id: result.insertId };
}
const organizationId = Number(organization.id);

let ranch = await one('SELECT id FROM ranches WHERE organization_id=? LIMIT 1', [organizationId]);
if (!ranch) {
  const result = await run(
    `INSERT INTO ranches (organization_id,name,country,department,city,surface_hectares,production_type,status)
     VALUES (?,'Rancho Los Tajibos','Bolivia','Santa Cruz','Warnes',320,'Engorde','ACTIVE')`,
    [organizationId],
  );
  ranch = { id: result.insertId };
  const ranchId = Number(ranch.id);
  await run(
    `INSERT INTO zones (ranch_id,name,zone_type,capacity,created_by,status)
     VALUES (?,'Potrero Grande','GRAZING',60,?,'ACTIVE')`,
    [ranchId, userId],
  );
  const breed = await one("SELECT id FROM breeds WHERE name IN ('Nelore','Brahman') LIMIT 1");
  for (const [code, sex, value] of [
    ['V-001', 'FEMALE', 2100],
    ['V-002', 'MALE', 2600],
    ['V-003', 'FEMALE', 1950],
  ] as const)
    await run(
      `INSERT INTO animals (organization_id,ranch_id,breed_id,code,ear_tag,sex,estimated_value,created_by,
        health_status,animal_status)
       VALUES (?,?,?,?,?,?,?,?,'HEALTHY','ACTIVE')`,
      [organizationId, ranchId, breed?.id ?? null, code, code, sex, value, userId],
    );
}

// Prueba del plan Estándar terminada: sin suscripción vigente y con el plazo de eliminación corriendo.
const plan = await one("SELECT id FROM plans WHERE code='STANDARD' LIMIT 1");
await run('DELETE FROM subscriptions WHERE organization_id=? AND stripe_subscription_id IS NULL', [
  organizationId,
]);
await run(
  `INSERT INTO subscriptions (organization_id,plan_id,billing_period,start_date,end_date,agreed_price,currency,status)
   VALUES (?,?,'TRIAL',DATE_SUB(NOW(),INTERVAL ? DAY),DATE_SUB(NOW(),INTERVAL ? DAY),0,'USD','TRIAL')`,
  [organizationId, plan?.id, TRIAL_DAYS + DAYS_SINCE_EXPIRY, DAYS_SINCE_EXPIRY],
);
await run('UPDATE organizations SET payment_lapsed_at=DATE_SUB(NOW(),INTERVAL ? DAY) WHERE id=?', [
  DAYS_SINCE_EXPIRY,
  organizationId,
]);

console.log(`Cuenta vencida lista: ${EMAIL} / ${PASSWORD} (organización ${organizationId}).`);
await databasePool.end();
