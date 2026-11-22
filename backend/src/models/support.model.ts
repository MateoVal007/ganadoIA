import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';

async function supportAgentId(userId: number) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    "SELECT id FROM platform_admins WHERE user_id=? AND admin_type='SUPPORT' AND is_active=1 LIMIT 1",
    [userId],
  );
  return rows[0] ? Number(rows[0].id) : null;
}

async function organizationForUser(userId: number, ranchId: number) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    `SELECT r.organization_id organizationId FROM ranches r
     JOIN organizations o ON o.id=r.organization_id
     LEFT JOIN organization_users ou ON ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
     LEFT JOIN user_ranches ur ON ur.organization_user_id=ou.id AND ur.ranch_id=r.id
     WHERE r.id=? AND r.status='ACTIVE' AND r.deleted_at IS NULL AND o.status='ACTIVE' AND (o.owner_user_id=? OR ur.ranch_id IS NOT NULL) LIMIT 1`,
    [userId, ranchId, userId],
  );
  if (!rows[0]) throw new AppError(403, 'No tienes acceso a este rancho.');
  return Number(rows[0].organizationId);
}

async function authorizedTicket(userId: number, ticketId: number) {
  const agentId = await supportAgentId(userId);
  const [rows] = await databasePool.query<RowDataPacket[]>(
    `SELECT st.* FROM support_tickets st
     WHERE st.id=? AND (st.created_by=? OR (? IS NOT NULL AND (st.assigned_platform_admin_id=? OR (st.assigned_platform_admin_id IS NULL AND st.status='NEW')))) LIMIT 1`,
    [ticketId, userId, agentId, agentId],
  );
  if (!rows[0]) throw new AppError(403, 'No tienes acceso a este caso.');
  return { ticket: rows[0], agentId };
}

const ticketSelect = `SELECT st.id,st.ticket_number ticketNumber,st.subject,st.category,st.priority,st.status,
 st.assigned_platform_admin_id assignedAgentId,st.created_at createdAt,st.updated_at updatedAt,
 CONCAT(u.first_name,' ',u.last_name) customer,u.email customerEmail,o.name organization
 FROM support_tickets st JOIN users u ON u.id=st.created_by JOIN organizations o ON o.id=st.organization_id`;

export const supportRepository = {
  async tickets(userId: number) {
    const agentId = await supportAgentId(userId);
    if (agentId) {
      const [rows] = await databasePool.query<RowDataPacket[]>(
        `${ticketSelect} WHERE (st.status='NEW' AND st.assigned_platform_admin_id IS NULL)
         OR st.assigned_platform_admin_id=? ORDER BY FIELD(st.status,'IN_REVIEW','WAITING_RESPONSE','NEW','RESOLVED','CLOSED'),st.updated_at DESC`,
        [agentId],
      );
      return { mode: 'agent', tickets: rows };
    }
    const [rows] = await databasePool.query<RowDataPacket[]>(
      `${ticketSelect} WHERE st.created_by=? ORDER BY st.updated_at DESC`,
      [userId],
    );
    return { mode: 'customer', tickets: rows };
  },

  async create(
    userId: number,
    input: {
      ranchId: number;
      subject: string;
      category?: string;
      priority: string;
      message: string;
    },
  ) {
    if (await supportAgentId(userId))
      throw new AppError(403, 'Las cuentas de soporte no pueden crear casos de cliente.');
    const organizationId = await organizationForUser(userId, input.ranchId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO support_tickets (organization_id,created_by,ticket_number,subject,category,priority,status)
         VALUES (?,?,CONCAT('SUP-',DATE_FORMAT(NOW(),'%Y%m%d'),'-',UPPER(SUBSTRING(REPLACE(UUID(),'-',''),1,8))),?,?,?,'NEW')`,
        [organizationId, userId, input.subject, input.category ?? null, input.priority],
      );
      await connection.execute(
        'INSERT INTO support_messages (ticket_id,sender_user_id,message) VALUES (?,?,?)',
        [result.insertId, userId, input.message],
      );
      await connection.commit();
      return { id: result.insertId, message: 'Tu caso fue enviado al equipo de soporte.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async messages(userId: number, ticketId: number) {
    await authorizedTicket(userId, ticketId);
    const [rows] = await databasePool.query<RowDataPacket[]>(
      `SELECT sm.id,sm.message,sm.created_at createdAt,
       CASE WHEN sm.sender_platform_admin_id IS NOT NULL THEN 'agent' ELSE 'customer' END sender,
       COALESCE(CONCAT(au.first_name,' ',au.last_name),CONCAT(cu.first_name,' ',cu.last_name)) senderName
       FROM support_messages sm LEFT JOIN platform_admins pa ON pa.id=sm.sender_platform_admin_id
       LEFT JOIN users au ON au.id=pa.user_id LEFT JOIN users cu ON cu.id=sm.sender_user_id
       WHERE sm.ticket_id=? AND sm.is_internal_note=0 ORDER BY sm.created_at`,
      [ticketId],
    );
    return rows;
  },

  async sendMessage(userId: number, ticketId: number, message: string) {
    const { ticket, agentId } = await authorizedTicket(userId, ticketId);
    if (['RESOLVED', 'CLOSED'].includes(String(ticket.status)))
      throw new AppError(
        409,
        'Este caso ya está cerrado. Puedes abrir uno nuevo si necesitas ayuda.',
      );
    if (agentId && Number(ticket.assigned_platform_admin_id) !== agentId)
      throw new AppError(409, 'Debes aceptar el caso antes de responder.');
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [updated] = await connection.execute<ResultSetHeader>(
        `UPDATE support_tickets SET status=IF(?,'WAITING_RESPONSE',IF(assigned_platform_admin_id IS NULL,'NEW','IN_REVIEW')) WHERE id=? AND status NOT IN ('RESOLVED','CLOSED')
         AND (created_by=? OR assigned_platform_admin_id=?)`,
        [agentId !== null, ticketId, userId, agentId],
      );
      if (!updated.affectedRows) throw new AppError(409, 'El caso cambió de estado. Actualiza la conversación.');
      await connection.execute(
        'INSERT INTO support_messages (ticket_id,sender_user_id,sender_platform_admin_id,message) VALUES (?,?,?,?)',
        [ticketId, agentId ? null : userId, agentId, message],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    return { message: 'Mensaje enviado.' };
  },

  async accept(userId: number, ticketId: number) {
    const agentId = await supportAgentId(userId);
    if (!agentId) throw new AppError(403, 'Solo un agente de soporte puede aceptar casos.');
    const [result] = await databasePool.execute<ResultSetHeader>(
      "UPDATE support_tickets SET assigned_platform_admin_id=?,status='IN_REVIEW' WHERE id=? AND assigned_platform_admin_id IS NULL AND status='NEW'",
      [agentId, ticketId],
    );
    if (!result.affectedRows) throw new AppError(409, 'Este caso ya fue aceptado por otro agente.');
    return { message: 'Caso asignado correctamente.' };
  },

  async close(userId: number, ticketId: number) {
    const { ticket, agentId } = await authorizedTicket(userId, ticketId);
    if (agentId && Number(ticket.assigned_platform_admin_id) !== agentId)
      throw new AppError(403, 'Este caso pertenece a otro agente.');
    await databasePool.execute("UPDATE support_tickets SET status='CLOSED' WHERE id=?", [ticketId]);
    return { message: 'Caso cerrado. Puedes abrir uno nuevo cuando lo necesites.' };
  },
  async remove(userId: number, ticketId: number) {
    const { ticket, agentId } = await authorizedTicket(userId, ticketId);
    if (!['RESOLVED', 'CLOSED'].includes(String(ticket.status)))
      throw new AppError(409, 'Solo puedes eliminar conversaciones cerradas.');
    if (agentId && Number(ticket.assigned_platform_admin_id) !== agentId)
      throw new AppError(403, 'Este caso pertenece a otro agente.');
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute('DELETE FROM support_messages WHERE ticket_id=?', [ticketId]);
      await connection.execute('DELETE FROM support_tickets WHERE id=?', [ticketId]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    return { message: 'Conversación eliminada correctamente.' };
  },
};
