import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { databasePool } from '../config/database.js';
import { assertWithinLimit, planLimits } from '../modules/subscriptions/plan-limits.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error-handler.js';
import { authRepository } from '../models/auth.model.js';
import type { RowDataPacket } from 'mysql2';
import {
  assertMailConfigured,
  deliverRanchInvitation,
  deliverWelcomeCredentials,
} from './code-delivery.service.js';

const roleNames = {
  CO_OWNER: 'Co-Propietario',
  VETERINARIAN: 'Veterinario',
  FIELD_COLLABORATOR: 'Colaborador',
  PARTNER: 'Socio',
} as const;
const temporaryPassword = () => `Ganado-${crypto.randomBytes(4).toString('hex')}!Aa1`;
const verificationCode = () => crypto.randomInt(100000, 1000000).toString();

export const collaboratorService = {
  async invite(inviterId: number, input: { email: string; role: keyof typeof roleNames }) {
    assertMailConfigured();
    const [contexts] = await databasePool.query<RowDataPacket[]>(
      `SELECT o.id organizationId,o.country,r.id ranchId,r.name ranchName
       FROM organizations o JOIN ranches r ON r.organization_id=o.id AND r.status='ACTIVE'
       WHERE o.owner_user_id=? AND o.status='ACTIVE' ORDER BY r.id LIMIT 1`,
      [inviterId],
    );
    const context = contexts[0];
    if (!context)
      throw new AppError(403, 'Solo el propietario del rancho puede invitar colaboradores.');
    await databasePool.query('SELECT id FROM organizations WHERE id=? FOR UPDATE', [
      context.organizationId,
    ]);
    // Cuenta colaboradores activos e invitados pendientes contra el plan vigente.
    const [members] = await databasePool.query<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT user_id) used FROM organization_users
       WHERE organization_id=? AND user_id<>? AND status IN ('ACTIVE','INVITED')`,
      [context.organizationId, inviterId],
    );
    assertWithinLimit(
      await planLimits(Number(context.organizationId)),
      'MEMBERS',
      Number(members[0]?.used ?? 0),
    );
    const roleName = roleNames[input.role];
    const [roles] = await databasePool.query<RowDataPacket[]>(
      'SELECT id,name FROM roles WHERE name=? AND is_active=1 LIMIT 1',
      [roleName],
    );
    const role = roles[0];
    if (!role) throw new AppError(400, 'El rol seleccionado no está disponible.');
    let user = await authRepository.findUserByEmail(input.email);
    let created = false;
    let password = '';
    let code = '';
    if (user) {
      const [ownedRanches] = await databasePool.query<RowDataPacket[]>(
        "SELECT id FROM organizations WHERE owner_user_id=? AND status='ACTIVE' LIMIT 1",
        [user.id],
      );
      if (ownedRanches[0])
        throw new AppError(
          409,
          'Este correo ya posee un rancho y corresponde a una cuenta de propietario. No puede ser invitado como colaborador.',
        );
      const [globalRoles] = await databasePool.query<RowDataPacket[]>(
        `SELECT DISTINCT ro.name FROM organization_users ou
        JOIN user_roles ur ON ur.organization_user_id=ou.id JOIN roles ro ON ro.id=ur.role_id
        WHERE ou.user_id=? AND ou.status='ACTIVE' LIMIT 1`,
        [user.id],
      );
      const globalRole = globalRoles[0]?.name;
      if (globalRole && globalRole !== roleName)
        throw new AppError(
          409,
          `Este correo está vinculado a una cuenta de ${globalRole}. Debes asignarle ese mismo rol.`,
        );
    } else {
      password = temporaryPassword();
      code = verificationCode();
      const local =
        (input.email.split('@')[0] ?? '').replace(/[^a-zA-Z0-9]/g, ' ').trim() || 'Usuario';
      const userId = await authRepository.createUser({
        firstName: local.slice(0, 100),
        lastName: 'Invitado',
        email: input.email,
        country: String(context.country),
        passwordHash: await bcrypt.hash(password, 12),
        mustChangePassword: true,
      });
      await databasePool.execute('UPDATE users SET onboarding_completed=TRUE WHERE id=?', [userId]);
      await authRepository.createCode(
        userId,
        'EMAIL_VERIFICATION',
        await bcrypt.hash(code, 12),
        new Date(Date.now() + env.AUTH_CODE_TTL_MINUTES * 60000),
      );
      user = await authRepository.findUserById(userId);
      created = true;
    }
    if (!user) throw new AppError(500, 'No se pudo preparar la cuenta invitada.');
    const [existingMembership] = await databasePool.query<RowDataPacket[]>(
      "SELECT id,status FROM organization_users WHERE organization_id=? AND user_id=? AND status IN ('ACTIVE','INVITED') LIMIT 1",
      [context.organizationId, user.id],
    );
    if (existingMembership[0])
      throw new AppError(
        409,
        existingMembership[0].status === 'INVITED'
          ? 'Esta persona ya tiene una invitación pendiente.'
          : 'Esta persona ya pertenece a tu organización.',
      );
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT INTO organization_users (organization_id,user_id,status,start_date,end_date)
         VALUES (?,?,?,IF(?='ACTIVE',CURRENT_DATE,NULL),NULL)
         ON DUPLICATE KEY UPDATE status=VALUES(status),start_date=VALUES(start_date),end_date=NULL`,
        [
          context.organizationId,
          user.id,
          created ? 'ACTIVE' : 'INVITED',
          created ? 'ACTIVE' : 'INVITED',
        ],
      );
      const [memberships] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM organization_users WHERE organization_id=? AND user_id=? LIMIT 1',
        [context.organizationId, user.id],
      );
      const membership = memberships[0];
      if (!membership) throw new Error('No se pudo crear la membresía del colaborador.');
      await connection.execute(
        'INSERT IGNORE INTO user_roles (organization_user_id,role_id) VALUES (?,?)',
        [membership.id, role.id],
      );
      if (created)
        await connection.execute(
          `INSERT IGNORE INTO user_ranches (organization_user_id,ranch_id)
           SELECT ?,r.id FROM ranches r
           WHERE r.organization_id=? AND r.status='ACTIVE' AND r.deleted_at IS NULL`,
          [membership.id, context.organizationId],
        );
      await connection.execute(
        `INSERT INTO invitations (organization_id,ranch_id,invited_by,requested_role_id,email,token_hash,status,expires_at,accepted_at)
        VALUES (?,?,?,?,?,SHA2(UUID(),256),?,DATE_ADD(NOW(),INTERVAL 7 DAY),IF(?='ACCEPTED',NOW(),NULL))`,
        [
          context.organizationId,
          context.ranchId,
          inviterId,
          role.id,
          input.email,
          created ? 'ACCEPTED' : 'PENDING',
          created ? 'ACCEPTED' : 'PENDING',
        ],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    if (created) await deliverWelcomeCredentials(input.email, password, code);
    else await deliverRanchInvitation(input.email, String(context.ranchName), roleName);
    return {
      message: created
        ? 'Cuenta creada e invitación enviada con credenciales temporales.'
        : 'Invitación enviada a la cuenta existente.',
      role: roleName,
    };
  },
  async remove(ownerId: number, membershipId: number) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [memberships] = await connection.query<RowDataPacket[]>(
        `SELECT ou.id,ou.organization_id organizationId,ou.user_id userId,ou.status,u.email,o.owner_user_id ownerUserId
         FROM organization_users ou
         JOIN organizations o ON o.id=ou.organization_id AND o.owner_user_id=? AND o.status='ACTIVE'
         JOIN users u ON u.id=ou.user_id
         WHERE ou.id=? AND ou.status IN ('ACTIVE','INVITED') LIMIT 1 FOR UPDATE`,
        [ownerId, membershipId],
      );
      const membership = memberships[0];
      if (!membership) throw new AppError(404, 'El miembro no existe o ya fue expulsado.');
      if (Number(membership.userId) === Number(membership.ownerUserId))
        throw new AppError(409, 'La cuenta propietaria no puede ser expulsada del rancho.');
      await connection.execute('DELETE FROM user_ranches WHERE organization_user_id=?', [
        membershipId,
      ]);
      await connection.execute('DELETE FROM user_roles WHERE organization_user_id=?', [
        membershipId,
      ]);
      await connection.execute(
        "UPDATE organization_users SET status='INACTIVE',end_date=CURRENT_DATE WHERE id=?",
        [membershipId],
      );
      await connection.execute(
        `UPDATE invitations SET status='CANCELLED'
         WHERE organization_id=? AND LOWER(email)=LOWER(?) AND status='PENDING'`,
        [membership.organizationId, membership.email],
      );
      await connection.commit();
      return {
        message:
          membership.status === 'INVITED'
            ? 'Invitación cancelada. El espacio volvió a estar disponible.'
            : 'Miembro expulsado. El espacio de invitación volvió a estar disponible.',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async respond(userId: number, invitationId: number, accept: boolean) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [invitations] = await connection.query<RowDataPacket[]>(
        `SELECT i.id,i.organization_id organizationId,i.ranch_id ranchId,ou.id membershipId
         FROM invitations i
         JOIN users u ON LOWER(u.email)=LOWER(i.email) AND u.id=?
         JOIN organization_users ou ON ou.organization_id=i.organization_id AND ou.user_id=u.id
         WHERE i.id=? AND i.status='PENDING' AND i.expires_at>NOW()
         LIMIT 1 FOR UPDATE`,
        [userId, invitationId],
      );
      const invitation = invitations[0];
      if (!invitation)
        throw new AppError(404, 'La invitación no existe, venció o ya fue respondida.');
      if (accept) {
        await connection.execute(
          "UPDATE invitations SET status='ACCEPTED',accepted_at=NOW() WHERE id=?",
          [invitationId],
        );
        await connection.execute(
          "UPDATE organization_users SET status='ACTIVE',start_date=CURRENT_DATE,end_date=NULL WHERE id=?",
          [invitation.membershipId],
        );
        await connection.execute(
          `INSERT IGNORE INTO user_ranches (organization_user_id,ranch_id)
           SELECT ?,r.id FROM ranches r
           WHERE r.organization_id=? AND r.status='ACTIVE' AND r.deleted_at IS NULL`,
          [invitation.membershipId, invitation.organizationId],
        );
      } else {
        await connection.execute("UPDATE invitations SET status='CANCELLED' WHERE id=?", [
          invitationId,
        ]);
        await connection.execute('DELETE FROM user_roles WHERE organization_user_id=?', [
          invitation.membershipId,
        ]);
        await connection.execute('DELETE FROM user_ranches WHERE organization_user_id=?', [
          invitation.membershipId,
        ]);
        await connection.execute(
          "UPDATE organization_users SET status='INACTIVE',end_date=CURRENT_DATE WHERE id=?",
          [invitation.membershipId],
        );
      }
      await connection.commit();
      return {
        message: accept
          ? 'Invitación aceptada. Todos los ranchos de la organización están disponibles en tu cuenta.'
          : 'Invitación rechazada.',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};
