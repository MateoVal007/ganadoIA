import { allocateAnimalCodes } from './animal-code.model.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { AppError } from '../middleware/error-handler.js';
import { assertWithinLimit, planLimitsById } from './plan-limits.model.js';
import type { AuthCodePurpose, AuthCodeRecord, UserRecord } from './auth.types.js';
import { withUniquePhone } from '../services/phone-validation.service.js';

type UserRow = RowDataPacket & UserRecord;
type CodeRow = RowDataPacket & AuthCodeRecord;

// Columna o tabla de una migración aún no aplicada (030/031): la API sigue funcionando sin ella.
const isMissingColumn = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error.code === 'ER_BAD_FIELD_ERROR' || error.code === 'ER_NO_SUCH_TABLE');

export interface SessionState {
  active: boolean;
  changedAt: number | null;
  keepHash: string | null;
  revoked: boolean;
}

export const authRepository = {
  async cleanupStaleUnverifiedUsers() {
    const connection = await databasePool.getConnection();
    const stale = 'u.email_verified_at IS NULL AND u.created_at < DATE_SUB(NOW(),INTERVAL 2 DAY)';
    try {
      await connection.beginTransaction();
      await connection.query(
        `DELETE i FROM invitations i JOIN users u ON LOWER(u.email)=LOWER(i.email) WHERE ${stale}`,
      );
      await connection.query(
        `DELETE ur FROM user_roles ur JOIN organization_users ou ON ou.id=ur.organization_user_id JOIN users u ON u.id=ou.user_id WHERE ${stale}`,
      );
      await connection.query(
        `DELETE ux FROM user_ranches ux JOIN organization_users ou ON ou.id=ux.organization_user_id JOIN users u ON u.id=ou.user_id WHERE ${stale}`,
      );
      await connection.query(
        `DELETE ou FROM organization_users ou JOIN users u ON u.id=ou.user_id WHERE ${stale}`,
      );
      await connection.query(
        `DELETE ac FROM auth_codes ac JOIN users u ON u.id=ac.user_id WHERE ${stale}`,
      );
      const [result] = await connection.execute<ResultSetHeader>(
        `DELETE u FROM users u LEFT JOIN organizations o ON o.owner_user_id=u.id WHERE ${stale} AND o.id IS NULL`,
      );
      await connection.commit();
      return result.affectedRows;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async findGlobalRole(userId: number) {
    const [rows] = await databasePool.query<RowDataPacket[]>(
      `SELECT CASE
        WHEN EXISTS (SELECT 1 FROM platform_admins pa WHERE pa.user_id=? AND pa.admin_type='SUPPORT' AND pa.is_active=1) THEN 'SUPPORT'
        WHEN EXISTS (SELECT 1 FROM platform_admins pa WHERE pa.user_id=? AND pa.is_active=1) THEN 'PLATFORM_ADMIN'
        WHEN EXISTS (SELECT 1 FROM organizations o WHERE o.owner_user_id=? AND o.status='ACTIVE') THEN 'RANCH_OWNER'
        ELSE COALESCE((
          SELECT CASE r.name
            WHEN 'Propietario' THEN 'RANCH_OWNER'
            WHEN 'Co-Propietario' THEN 'CO_OWNER'
            WHEN 'Veterinario' THEN 'VETERINARIAN'
            WHEN 'Socio' THEN 'PARTNER'
            ELSE 'FIELD_COLLABORATOR'
          END
          FROM organization_users ou
          JOIN user_roles ur ON ur.organization_user_id=ou.id
          JOIN roles r ON r.id=ur.role_id
          WHERE ou.user_id=? AND ou.status='ACTIVE'
          ORDER BY FIELD(r.name,'Co-Propietario','Veterinario','Socio','Colaborador')
          LIMIT 1
        ), 'RANCH_OWNER') END role`,
      [userId, userId, userId, userId],
    );
    return String(rows[0]?.role ?? 'RANCH_OWNER');
  },
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const [rows] = await databasePool.query<UserRow[]>(
      'SELECT * FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1',
      [email],
    );
    return rows[0] ?? null;
  },

  async findUserById(id: number): Promise<UserRecord | null> {
    const [rows] = await databasePool.query<UserRow[]>(
      'SELECT * FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id],
    );
    return rows[0] ?? null;
  },

  async createUser(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    country?: string;
    passwordHash: string;
    mustChangePassword?: boolean;
  }): Promise<number> {
    return withUniquePhone(input.phone, null, async (connection, phone) => {
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users
         (first_name, last_name, email, phone, country, password_hash, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          input.firstName,
          input.lastName,
          input.email,
          phone,
          input.country ?? null,
          input.passwordHash,
          input.mustChangePassword ?? false,
        ],
      );
      return result.insertId;
    });
  },

  async deleteUser(id: number) {
    await databasePool.execute('DELETE FROM users WHERE id = ?', [id]);
  },

  async createCode(userId: number, purpose: AuthCodePurpose, codeHash: string, expiresAt: Date) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `UPDATE auth_codes SET consumed_at = NOW()
         WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL`,
        [userId, purpose],
      );
      await connection.execute(
        `INSERT INTO auth_codes (user_id, purpose, code_hash, expires_at)
         VALUES (?, ?, ?, ?)`,
        [userId, purpose, codeHash, expiresAt],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async findActiveCode(userId: number, purpose: AuthCodePurpose): Promise<AuthCodeRecord | null> {
    const [rows] = await databasePool.query<CodeRow[]>(
      `SELECT id, user_id, code_hash, expires_at, attempts, max_attempts, consumed_at
       FROM auth_codes
       WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [userId, purpose],
    );
    return rows[0] ?? null;
  },

  async incrementCodeAttempts(id: number) {
    await databasePool.execute('UPDATE auth_codes SET attempts = attempts + 1 WHERE id = ?', [id]);
  },

  async consumeCode(id: number, connection?: PoolConnection) {
    const executor = connection ?? databasePool;
    await executor.execute('UPDATE auth_codes SET consumed_at = NOW() WHERE id = ?', [id]);
  },

  async markEmailVerified(userId: number, codeId: number) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        'UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?',
        [userId],
      );
      await this.consumeCode(codeId, connection);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async updatePassword(userId: number, passwordHash: string, codeId?: number) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        'UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ?',
        [passwordHash, userId],
      );
      if (codeId) await this.consumeCode(codeId, connection);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async updatePasswordAndCompleteFirstAccess(userId: number, passwordHash: string) {
    await databasePool.execute(
      'UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ?',
      [passwordHash, userId],
    );
  },

  /**
   * Registra el cambio de contraseña: las sesiones emitidas antes dejan de valer, salvo la que se
   * identifica con keepHash (la del dispositivo desde el que se cambió). Sin la migración 030 no
   * revoca nada, para no impedir el cambio de contraseña.
   */
  async revokeSessions(userId: number, keepHash: string | null, changedAt: number) {
    try {
      // changedAt viene del reloj de la API (el mismo que fecha las sesiones), no del de MySQL:
      // si los relojes difieren unos segundos, una sesión anterior al cambio parecería posterior.
      await databasePool.query(
        'UPDATE users SET password_changed_at = FROM_UNIXTIME(?), session_keep_hash = ? WHERE id = ?',
        [changedAt, keepHash, userId],
      );
    } catch (error) {
      if (!isMissingColumn(error)) throw error;
      console.warn('Falta la migración 030: no se revocaron las sesiones anteriores.');
    }
  },

  /**
   * Estado que decide si una sesión sigue valiendo: cuenta activa, último cambio de contraseña
   * (segundos Unix), sesión que se conservó en ese cambio y si este token se cerró con logout.
   * Si faltan las migraciones 030/031 solo se comprueba que la cuenta siga activa.
   */
  async sessionState(userId: number, tokenHash: string): Promise<SessionState> {
    try {
      const [rows] = await databasePool.query<RowDataPacket[]>(
        `SELECT u.status, u.deleted_at IS NOT NULL deleted,
           UNIX_TIMESTAMP(u.password_changed_at) changedAt, u.session_keep_hash keepHash,
           EXISTS(SELECT 1 FROM revoked_sessions rs WHERE rs.token_hash = ?) revoked
         FROM users u WHERE u.id = ? LIMIT 1`,
        [tokenHash, userId],
      );
      const row = rows[0];
      return {
        active: Boolean(row) && row?.status === 'ACTIVE' && !Number(row?.deleted),
        changedAt: row?.changedAt == null ? null : Number(row.changedAt),
        keepHash: row?.keepHash ? String(row.keepHash) : null,
        revoked: Boolean(Number(row?.revoked ?? 0)),
      };
    } catch (error) {
      if (!isMissingColumn(error)) throw error;
      const [rows] = await databasePool.query<RowDataPacket[]>(
        'SELECT status, deleted_at IS NOT NULL deleted FROM users WHERE id = ? LIMIT 1',
        [userId],
      );
      const row = rows[0];
      return {
        active: Boolean(row) && row?.status === 'ACTIVE' && !Number(row?.deleted),
        changedAt: null,
        keepHash: null,
        revoked: false,
      };
    }
  },

  /** Cierra una sesión concreta (logout) hasta su expiración y limpia las ya vencidas. */
  async revokeToken(userId: number, tokenHash: string, expiresAt: number) {
    try {
      await databasePool.query(
        'INSERT IGNORE INTO revoked_sessions (token_hash, user_id, expires_at) VALUES (?, ?, FROM_UNIXTIME(?))',
        [tokenHash, userId, expiresAt],
      );
      await databasePool.query('DELETE FROM revoked_sessions WHERE expires_at < NOW() LIMIT 500');
    } catch (error) {
      if (!isMissingColumn(error)) throw error;
      console.warn('Falta la migración 031: el logout no se registró en el servidor.');
    }
  },

  async completeOnboarding(userId: number) {
    await databasePool.execute('UPDATE users SET onboarding_completed = TRUE WHERE id = ?', [
      userId,
    ]);
  },
  async saveOnboarding(
    userId: number,
    input: {
      organizationName: string;
      ranchName: string;
      country: string;
      department: string;
      city: string;
      surface?: string;
      productionType: string;
      planCode: string;
      zones: Array<{
        id: string;
        name: string;
        zoneType: string;
        capacity?: number;
        description?: string;
      }>;
      animals: Array<{
        earTag: string;
        breed: string;
        sex: 'Hembra' | 'Macho';
        birthDate?: string;
        initialWeight?: number;
        zoneEntryId?: string;
        estimatedValue?: number;
      }>;
      collaborators: Array<{ email: string; role: string }>;
    },
  ) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      // El plan elegido se valida antes de crear nada: la configuración inicial tampoco puede
      // superar sus límites de ranchos, animales ni colaboradores.
      const [plan] = await connection.query<RowDataPacket[]>(
        "SELECT id,name,currency,trial_days FROM plans WHERE code=? AND status='ACTIVE' LIMIT 1",
        [input.planCode],
      );
      if (!plan[0]) throw new AppError(400, 'El plan seleccionado no está disponible.');
      const limits = await planLimitsById(Number(plan[0].id), String(plan[0].name), connection);
      assertWithinLimit(limits, 'RANCHES', 0, 1);
      if (input.animals.length) assertWithinLimit(limits, 'ANIMALS', 0, input.animals.length);
      if (input.collaborators.length)
        assertWithinLimit(limits, 'MEMBERS', 0, input.collaborators.length);
      const [existing] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM organizations WHERE owner_user_id=? LIMIT 1',
        [userId],
      );
      let organizationId = Number(existing[0]?.id ?? 0);
      if (!organizationId) {
        const [organization] = await connection.execute<ResultSetHeader>(
          "INSERT INTO organizations (owner_user_id,name,business_name,country,city,status) VALUES (?,?,?,?,?,'ACTIVE')",
          [userId, input.organizationName, input.organizationName, input.country, input.city],
        );
        organizationId = organization.insertId;
      }
      await connection.query('SELECT id FROM organizations WHERE id=? FOR UPDATE', [organizationId]);
      const [ranchResult] = await connection.execute<ResultSetHeader>(
        "INSERT INTO ranches (organization_id,name,country,department,city,surface_hectares,production_type,status) VALUES (?,?,?,?,?,?,?,'ACTIVE')",
        [
          organizationId,
          input.ranchName,
          input.country,
          input.department,
          input.city,
          Number.parseFloat(input.surface ?? '') || null,
          input.productionType,
        ],
      );
      const ranchId = ranchResult.insertId;
      const [membership] = await connection.execute<ResultSetHeader>(
        "INSERT INTO organization_users (organization_id,user_id,status,start_date) VALUES (?,?,'ACTIVE',CURRENT_DATE) ON DUPLICATE KEY UPDATE status='ACTIVE'",
        [organizationId, userId],
      );
      const [membershipRows] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM organization_users WHERE organization_id=? AND user_id=? LIMIT 1',
        [organizationId, userId],
      );
      const organizationUserId = membership.insertId || Number(membershipRows[0]?.id);
      if (!organizationUserId) throw new Error('No se pudo vincular el usuario a la organización.');
      await connection.execute(
        `INSERT IGNORE INTO user_roles (organization_user_id,role_id)
         SELECT ?,id FROM roles WHERE name='Propietario' AND organization_id IS NULL LIMIT 1`,
        [organizationUserId],
      );
      await connection.execute(
        'INSERT IGNORE INTO user_ranches (organization_user_id,ranch_id) VALUES (?,?)',
        [organizationUserId, ranchId],
      );
      const savedZoneIds = new Map<string, number>();
      for (const zone of input.zones) {
        const [createdZone] = await connection.execute<ResultSetHeader>(
          "INSERT INTO zones (ranch_id,name,zone_type,capacity,description,status,created_by) VALUES (?,?,?,?,?,'ACTIVE',?)",
          [
            ranchId,
            zone.name,
            zone.zoneType,
            zone.capacity ?? null,
            zone.description ?? null,
            userId,
          ],
        );
        savedZoneIds.set(zone.id, createdZone.insertId);
      }
      const codes = await allocateAnimalCodes(
        connection,
        organizationId,
        ranchId,
        input.ranchName,
        input.animals.length,
      );
      for (const [index, animal] of input.animals.entries()) {
        const [duplicates] = await connection.query<RowDataPacket[]>(
          'SELECT id FROM animals WHERE organization_id=? AND ear_tag=? AND deleted_at IS NULL LIMIT 1 FOR UPDATE',
          [organizationId, animal.earTag],
        );
        if (duplicates.length) throw new AppError(409, 'La caravana ya está registrada.');
        await connection.execute('INSERT IGNORE INTO breeds (name,is_active) VALUES (?,1)', [
          animal.breed,
        ]);
        const [breed] = await connection.query<RowDataPacket[]>(
          'SELECT id FROM breeds WHERE name=? LIMIT 1',
          [animal.breed],
        );
        if (!breed[0]) throw new Error('No se pudo registrar la raza seleccionada.');
        const [createdAnimal] = await connection.execute<ResultSetHeader>(
          "INSERT INTO animals (organization_id,ranch_id,current_zone_id,breed_id,code,ear_tag,sex,birth_date,estimated_value,created_by,health_status,animal_status) VALUES (?,?,?,?,?,?,?,?,?,?,'HEALTHY','ACTIVE')",
          [
            organizationId,
            ranchId,
            animal.zoneEntryId ? (savedZoneIds.get(animal.zoneEntryId) ?? null) : null,
            breed[0].id,
            codes[index],
            animal.earTag,
            animal.sex === 'Macho' ? 'MALE' : 'FEMALE',
            animal.birthDate ?? null,
            animal.estimatedValue ?? null,
            userId,
          ],
        );
        if (animal.initialWeight)
          await connection.execute(
            "INSERT INTO animal_weights (animal_id,weight_kg,weighing_date,method,registered_by) VALUES (?,?,NOW(),'Registro inicial',?)",
            [createdAnimal.insertId, animal.initialWeight, userId],
          );
      }
      for (const collaborator of input.collaborators) {
        await connection.execute(
          `INSERT INTO invitations (organization_id,invited_by,email,token_hash,status,expires_at)
          VALUES (?,?,?,SHA2(CONCAT(?,UUID()),256),'PENDING',DATE_ADD(NOW(),INTERVAL 7 DAY))`,
          [organizationId, userId, collaborator.email, collaborator.email],
        );
      }
      // El plan elegido se prueba gratis durante sus días de prueba; al terminar debe pagarse.
      await connection.execute(
        `INSERT INTO subscriptions (organization_id,plan_id,billing_period,start_date,end_date,agreed_price,currency,status)
        VALUES (?,?,'TRIAL',NOW(),DATE_ADD(NOW(),INTERVAL ? DAY),0,?,'TRIAL')`,
        [organizationId, plan[0].id, Number(plan[0].trial_days ?? 20), plan[0].currency],
      );
      await connection.execute('UPDATE users SET onboarding_completed=TRUE WHERE id=?', [userId]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};
