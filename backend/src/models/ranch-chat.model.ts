import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';

async function assertRanchAccess(userId: number, ranchId: number) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    `SELECT r.id,r.name,o.id organizationId
     FROM ranches r JOIN organizations o ON o.id=r.organization_id
     LEFT JOIN organization_users ou ON ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
     LEFT JOIN user_ranches urx ON urx.organization_user_id=ou.id AND urx.ranch_id=r.id
     WHERE r.id=? AND r.status='ACTIVE' AND r.deleted_at IS NULL AND o.status='ACTIVE' AND (o.owner_user_id=? OR urx.ranch_id IS NOT NULL)
     LIMIT 1`,
    [userId, ranchId, userId],
  );
  if (!rows[0]) throw new AppError(403, 'No tienes acceso a este rancho.');
  return rows[0];
}

async function assertPeerAccess(userId: number, peerUserId: number, ranchId: number) {
  if (userId === peerUserId) throw new AppError(400, 'Selecciona a otro integrante del rancho.');
  const ranch = await assertRanchAccess(userId, ranchId);
  const [rows] = await databasePool.query<RowDataPacket[]>(
    `SELECT u.id
     FROM ranches r JOIN organizations o ON o.id=r.organization_id
     JOIN users u ON u.id=? AND u.status='ACTIVE'
     LEFT JOIN organization_users ou ON ou.organization_id=o.id AND ou.user_id=u.id AND ou.status='ACTIVE'
     LEFT JOIN user_ranches urx ON urx.organization_user_id=ou.id AND urx.ranch_id=r.id
     WHERE r.id=? AND (o.owner_user_id=u.id OR urx.ranch_id IS NOT NULL)
     LIMIT 1`,
    [peerUserId, ranchId],
  );
  if (!rows[0]) throw new AppError(400, 'El usuario seleccionado no pertenece a este rancho.');
  return ranch;
}

const orderedUsers = (first: number, second: number) =>
  first < second ? [first, second] : [second, first];

export const ranchChatModel = {
  async contacts(userId: number, ranchId: number) {
    const ranch = await assertRanchAccess(userId, ranchId);
    const [rows] = await databasePool.query<RowDataPacket[]>(
      `SELECT members.id,members.firstName,members.lastName,members.profileImageData,members.role,
        c.id conversationId,c.updated_at updatedAt,
        (SELECT m.message_text FROM ranch_chat_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) lastMessage,
        (SELECT m.created_at FROM ranch_chat_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) lastMessageAt
       FROM (
         SELECT u.id,u.first_name firstName,u.last_name lastName,u.profile_image_data profileImageData,
           'Propietario' role
         FROM organizations o JOIN users u ON u.id=o.owner_user_id AND u.status='ACTIVE'
         WHERE o.id=?
         UNION ALL
         SELECT u.id,u.first_name,u.last_name,u.profile_image_data,COALESCE(ro.name,'Colaborador') role
         FROM organization_users ou JOIN users u ON u.id=ou.user_id AND u.status='ACTIVE'
         JOIN user_ranches urx ON urx.organization_user_id=ou.id AND urx.ranch_id=?
         LEFT JOIN user_roles ur ON ur.organization_user_id=ou.id
         LEFT JOIN roles ro ON ro.id=ur.role_id
         JOIN organizations member_org ON member_org.id=ou.organization_id
         WHERE ou.organization_id=? AND ou.status='ACTIVE'
           AND u.id<>member_org.owner_user_id
       ) members
       LEFT JOIN ranch_chat_conversations c ON c.ranch_id=?
        AND c.user_one_id=LEAST(?,members.id) AND c.user_two_id=GREATEST(?,members.id)
       WHERE members.id<>?
       ORDER BY (c.updated_at IS NULL),c.updated_at DESC,members.firstName,members.lastName`,
      [ranch.organizationId, ranchId, ranch.organizationId, ranchId, userId, userId, userId],
    );
    return { ranchId, ranchName: String(ranch.name), contacts: rows };
  },

  async conversation(userId: number, ranchId: number, peerUserId: number) {
    await assertPeerAccess(userId, peerUserId, ranchId);
    const [first, second] = orderedUsers(userId, peerUserId);
    const [conversations] = await databasePool.query<RowDataPacket[]>(
      `SELECT id FROM ranch_chat_conversations
       WHERE ranch_id=? AND user_one_id=? AND user_two_id=? LIMIT 1`,
      [ranchId, first, second],
    );
    if (!conversations[0]) return { conversationId: null, messages: [] };
    const conversationId = Number(conversations[0].id);
    const [messages] = await databasePool.query<RowDataPacket[]>(
      `SELECT m.id,m.sender_user_id senderUserId,m.message_text message,m.created_at createdAt,
        CONCAT(u.first_name,' ',u.last_name) senderName
       FROM ranch_chat_messages m JOIN users u ON u.id=m.sender_user_id
       WHERE m.conversation_id=? ORDER BY m.id ASC LIMIT 500`,
      [conversationId],
    );
    return { conversationId, messages };
  },

  async send(userId: number, ranchId: number, recipientId: number, message: string) {
    const ranch = await assertPeerAccess(userId, recipientId, ranchId);
    const [first, second] = orderedUsers(userId, recipientId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        `INSERT INTO ranch_chat_conversations (ranch_id,user_one_id,user_two_id)
         VALUES (?,?,?) ON DUPLICATE KEY UPDATE updated_at=NOW()`,
        [ranchId, first, second],
      );
      const [conversations] = await connection.query<RowDataPacket[]>(
        `SELECT id FROM ranch_chat_conversations
         WHERE ranch_id=? AND user_one_id=? AND user_two_id=? LIMIT 1 FOR UPDATE`,
        [ranchId, first, second],
      );
      const conversationId = Number(conversations[0]?.id);
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO ranch_chat_messages (conversation_id,sender_user_id,message_text)
         VALUES (?,?,?)`,
        [conversationId, userId, message],
      );
      const [senders] = await connection.query<RowDataPacket[]>(
        "SELECT CONCAT(first_name,' ',last_name) name FROM users WHERE id=? LIMIT 1",
        [userId],
      );
      const senderName = String(senders[0]?.name ?? 'un integrante');
      const title = `Nuevo mensaje en ${String(ranch.name)}`;
      const body = `Tienes mensajes nuevos de ${senderName}.`;
      const [updatedNotification] = await connection.execute<ResultSetHeader>(
        `UPDATE notifications
         SET title=?,body=?,created_at=NOW(),is_read=0,read_at=NULL
         WHERE user_id=? AND notification_type='RANCH_CHAT'
           AND reference_type='RANCH_CHAT_CONVERSATION' AND reference_id=? AND is_read=0`,
        [title, body, recipientId, conversationId],
      );
      if (!updatedNotification.affectedRows)
        await connection.execute(
          `INSERT INTO notifications
           (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
           VALUES (?,?,?,?,'RANCH_CHAT','RANCH_CHAT_CONVERSATION',?)`,
          [recipientId, ranch.organizationId, title, body, conversationId],
        );
      await connection.execute('UPDATE ranch_chat_conversations SET updated_at=NOW() WHERE id=?', [
        conversationId,
      ]);
      await connection.commit();
      return { id: result.insertId, conversationId, message: 'Mensaje enviado.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async clear(userId: number, ranchId: number, peerUserId: number) {
    await assertPeerAccess(userId, peerUserId, ranchId);
    const [first, second] = orderedUsers(userId, peerUserId);
    const [result] = await databasePool.query<ResultSetHeader>(
      `DELETE FROM ranch_chat_conversations
       WHERE ranch_id=? AND user_one_id=? AND user_two_id=?`,
      [ranchId, first, second],
    );
    return {
      message: result.affectedRows
        ? 'Conversación eliminada para ambos usuarios.'
        : 'La conversación ya estaba vacía.',
    };
  },
};
