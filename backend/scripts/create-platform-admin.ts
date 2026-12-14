import bcrypt from 'bcrypt';
import type { RowDataPacket } from 'mysql2';
import { databasePool } from '../src/config/database.js';

const [email, password, firstName = 'Admin', lastName = 'Sistema'] = process.argv.slice(2);
if (!email || !password)
  throw new Error('Uso: tsx scripts/create-platform-admin.ts correo contraseña');
if (password.length < 12) throw new Error('La contraseña debe tener al menos 12 caracteres.');

const connection = await databasePool.getConnection();
try {
  await connection.beginTransaction();
  const passwordHash = await bcrypt.hash(password, 12);
  await connection.execute(
    `INSERT INTO users (first_name,last_name,email,password_hash,must_change_password,onboarding_completed,email_verified_at,status)
     VALUES (?,?,?,?,0,1,NOW(),'ACTIVE')
     ON DUPLICATE KEY UPDATE first_name=VALUES(first_name),last_name=VALUES(last_name),
     must_change_password = ?,onboarding_completed=1,email_verified_at=COALESCE(email_verified_at,NOW()),status='ACTIVE',deleted_at=NULL`,
    [firstName, lastName, email.toLowerCase(), passwordHash, 0],
  );
  // Si la cuenta ya existía, también se reemplaza su contraseña por la nueva.
  await connection.execute('UPDATE users SET password_hash = ? WHERE email = ?', [
    passwordHash,
    email.toLowerCase(),
  ]);
  const [users] = await connection.query<RowDataPacket[]>(
    'SELECT id FROM users WHERE email=? LIMIT 1',
    [email.toLowerCase()],
  );
  await connection.execute(
    `INSERT INTO platform_admins (user_id,admin_type,is_active) VALUES (?,'SUPER_ADMIN',1)
     ON DUPLICATE KEY UPDATE admin_type='SUPER_ADMIN',is_active=1`,
    [users[0].id],
  );
  await connection.commit();
  console.log(`Administrador de plataforma creado: ${email.toLowerCase()}`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await databasePool.end();
}
