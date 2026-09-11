import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import type { AuthCodePurpose, AuthCodeRecord, UserRecord } from './auth.types.js';

type UserRow = RowDataPacket & UserRecord;
type CodeRow = RowDataPacket & AuthCodeRecord;

export const authRepository = {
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
    const [result] = await databasePool.execute<ResultSetHeader>(
      `INSERT INTO users
         (first_name, last_name, email, phone, country, password_hash, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.firstName,
        input.lastName,
        input.email,
        input.phone ?? null,
        input.country ?? null,
        input.passwordHash,
        input.mustChangePassword ?? false,
      ],
    );
    return result.insertId;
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

  async completeOnboarding(userId: number) {
    await databasePool.execute('UPDATE users SET onboarding_completed = TRUE WHERE id = ?', [
      userId,
    ]);
  },
};
