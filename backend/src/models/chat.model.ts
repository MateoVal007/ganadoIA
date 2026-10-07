import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../middleware/error-handler.js';
import { planLimits } from '../modules/subscriptions/plan-limits.js';

export type ChatRole = 'Propietario' | 'Co-Propietario' | 'Veterinario' | 'Colaborador' | 'Socio';

export interface ChatAccess {
  organizationId: number;
  ownerUserId: number;
  ranchId: number;
  ranchName: string;
  role: ChatRole;
}

const rows = async (sql: string, values: unknown[] = []) => {
  const [result] = await databasePool.query<RowDataPacket[]>(sql, values);
  return result;
};

// Conversación vigente del usuario en el rancho; "Nueva conversación" cierra la anterior.
async function currentConversationId(userId: number, ranchId: number) {
  const [conversation] = await rows(
    `SELECT id FROM chat_conversations
     WHERE user_id=? AND ranch_id=? AND status<>'CLOSED' ORDER BY id DESC LIMIT 1`,
    [userId, ranchId],
  );
  return conversation ? Number(conversation.id) : null;
}

export const chatRepository = {
  async access(userId: number, ranchId: number): Promise<ChatAccess> {
    const [context] = await rows(
      `SELECT o.id organizationId,o.owner_user_id ownerUserId,r.id ranchId,r.name ranchName,
        CASE WHEN o.owner_user_id=? THEN 'Propietario' ELSE COALESCE(ro.name,'Colaborador') END role
       FROM ranches r JOIN organizations o ON o.id=r.organization_id AND o.status='ACTIVE'
       LEFT JOIN organization_users ou ON ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
       LEFT JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=r.id
       LEFT JOIN user_roles ur ON ur.organization_user_id=ou.id
       LEFT JOIN roles ro ON ro.id=ur.role_id
       WHERE r.id=? AND r.status='ACTIVE' AND (o.owner_user_id=? OR ux.ranch_id IS NOT NULL)
       ORDER BY FIELD(ro.name,'Co-Propietario','Veterinario','Socio','Colaborador') LIMIT 1`,
      [userId, userId, ranchId, userId],
    );
    if (!context) throw new AppError(403, 'No tienes acceso a este rancho.');
    return {
      organizationId: Number(context.organizationId),
      ownerUserId: Number(context.ownerUserId),
      ranchId: Number(context.ranchId),
      ranchName: String(context.ranchName),
      role: String(context.role) as ChatRole,
    };
  },

  // Las respuestas de la IA se cuentan por organización y mes calendario contra AI_QUERIES del plan.
  async usage(organizationId: number) {
    const limits = await planLimits(organizationId);
    const [count] = await rows(
      `SELECT COUNT(*) used FROM chat_messages m JOIN chat_conversations c ON c.id=m.conversation_id
       WHERE c.organization_id=? AND m.sender_type='ASSISTANT'
       AND m.created_at>=DATE_FORMAT(CURRENT_DATE,'%Y-%m-01')`,
      [organizationId],
    );
    return {
      plan: limits.plan,
      limit: limits.limit('AI_QUERIES'),
      used: Number(count?.used ?? 0),
    };
  },

  async history(userId: number, ranchId: number, limit = 60) {
    const conversationId = await currentConversationId(userId, ranchId);
    if (!conversationId) return [];
    const [messages, escalations] = await Promise.all([
      rows(
        `SELECT m.id,m.sender_type senderType,m.sender_user_id senderUserId,c.user_id ownerId,
          m.message_text content,ai.topic,ai.can_answer canAnswer,m.created_at createdAt,
          ai.field_report_ids fieldReportIds,
          CONCAT(su.first_name,' ',su.last_name) senderName
         FROM chat_messages m JOIN chat_conversations c ON c.id=m.conversation_id
         LEFT JOIN chat_message_ai ai ON ai.message_id=m.id
         LEFT JOIN users su ON su.id=m.sender_user_id
         WHERE m.conversation_id=? ORDER BY m.id DESC LIMIT ?`,
        [conversationId, limit],
      ),
      rows(
        `SELECT e.id,e.question_message_id questionId,e.response_message_id responseId,e.status,
          CONCAT(u.first_name,' ',u.last_name) assignedName
         FROM chat_escalations e JOIN users u ON u.id=e.assigned_user_id
         WHERE e.conversation_id=? AND e.status<>'CANCELLED'`,
        [conversationId],
      ),
    ]);
    // Reportes de campo que acompañan las respuestas del asistente (solo de este rancho).
    const reportIdsOf = (value: unknown) =>
      (typeof value === 'string' ? (JSON.parse(value) as unknown) : value) as number[] | null;
    const allReportIds = [
      ...new Set(messages.flatMap((message) => reportIdsOf(message.fieldReportIds) ?? [])),
    ].map(Number);
    const reports = allReportIds.length
      ? await rows(
          `SELECT fr.id,fr.description,fr.image_data imageData,fr.created_at createdAt,
            CONCAT(u.first_name,' ',u.last_name) author
           FROM field_reports fr JOIN users u ON u.id=fr.submitted_by
           WHERE fr.ranch_id=? AND fr.id IN (?)`,
          [ranchId, allReportIds],
        )
      : [];
    // La respuesta de la IA hereda la derivación de la pregunta que la precede.
    let lastQuestionId: number | null = null;
    return messages.reverse().map((message) => {
      const id = Number(message.id);
      const sender =
        message.senderType === 'ASSISTANT'
          ? 'ASSISTANT'
          : Number(message.senderUserId) === Number(message.ownerId)
            ? 'USER'
            : 'RESPONSIBLE';
      if (sender === 'USER') lastQuestionId = id;
      const escalation = escalations.find((item) =>
        sender === 'RESPONSIBLE'
          ? Number(item.responseId) === id
          : Number(item.questionId) === (sender === 'USER' ? id : lastQuestionId),
      );
      return {
        id,
        sender,
        content: String(message.content),
        topic: message.topic ?? null,
        canAnswer: message.canAnswer === null ? null : Boolean(message.canAnswer),
        createdAt: message.createdAt,
        derivationId: escalation ? Number(escalation.id) : null,
        derivationStatus: escalation?.status ?? null,
        derivationTo: escalation?.assignedName ?? null,
        responderName: sender === 'RESPONSIBLE' ? message.senderName : null,
        reports: (reportIdsOf(message.fieldReportIds) ?? [])
          .map((reportId) => reports.find((report) => Number(report.id) === Number(reportId)))
          .filter(Boolean)
          .map((report) => ({
            id: Number(report!.id),
            description: String(report!.description ?? ''),
            imageData: report!.imageData ? String(report!.imageData) : null,
            author: report!.author ? String(report!.author) : null,
            createdAt: report!.createdAt,
          })),
      };
    });
  },

  async saveExchange(
    access: ChatAccess,
    userId: number,
    question: string,
    reply: {
      answer: string;
      canAnswer: boolean;
      topic: string;
      model: string;
      fieldReportIds: number[];
    },
  ) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      let conversationId = await currentConversationId(userId, access.ranchId);
      if (conversationId)
        await connection.execute('UPDATE chat_conversations SET updated_at=NOW() WHERE id=?', [
          conversationId,
        ]);
      else {
        const [conversation] = await connection.execute<ResultSetHeader>(
          `INSERT INTO chat_conversations (organization_id,user_id,ranch_id,title,status)
           VALUES (?,?,?,?,'OPEN')`,
          [access.organizationId, userId, access.ranchId, question.slice(0, 180)],
        );
        conversationId = conversation.insertId;
      }
      await connection.execute(
        `INSERT INTO chat_messages (conversation_id,sender_user_id,sender_type,message_text) VALUES (?,?,'USER',?)`,
        [conversationId, userId, question],
      );
      const [assistant] = await connection.execute<ResultSetHeader>(
        `INSERT INTO chat_messages (conversation_id,sender_user_id,sender_type,message_text) VALUES (?,NULL,'ASSISTANT',?)`,
        [conversationId, reply.answer],
      );
      await connection.execute(
        'INSERT INTO chat_message_ai (message_id,topic,can_answer,model,field_report_ids) VALUES (?,?,?,?,?)',
        [
          assistant.insertId,
          reply.topic,
          reply.canAnswer ? 1 : 0,
          reply.model,
          reply.fieldReportIds.length ? JSON.stringify(reply.fieldReportIds) : null,
        ],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  close(userId: number, ranchId: number) {
    return databasePool.execute(
      "UPDATE chat_conversations SET status='CLOSED' WHERE user_id=? AND ranch_id=? AND status<>'CLOSED'",
      [userId, ranchId],
    );
  },

  // La pregunta derivada es el último mensaje del usuario antes de la respuesta de la IA.
  async questionFor(userId: number, ranchId: number, assistantMessageId: number) {
    const [assistant] = await rows(
      `SELECT m.id,m.conversation_id conversationId,ai.topic FROM chat_messages m
       JOIN chat_conversations c ON c.id=m.conversation_id
       LEFT JOIN chat_message_ai ai ON ai.message_id=m.id
       WHERE m.id=? AND c.user_id=? AND c.ranch_id=? AND m.sender_type='ASSISTANT'`,
      [assistantMessageId, userId, ranchId],
    );
    if (!assistant) throw new AppError(404, 'No se encontró la respuesta del asistente.');
    const [question] = await rows(
      `SELECT q.id,q.message_text content,e.id escalationId FROM chat_messages q
       LEFT JOIN chat_escalations e ON e.question_message_id=q.id AND e.status<>'CANCELLED'
       WHERE q.conversation_id=? AND q.sender_type='USER' AND q.sender_user_id=? AND q.id<?
       ORDER BY q.id DESC LIMIT 1`,
      [assistant.conversationId, userId, assistantMessageId],
    );
    if (!question) throw new AppError(404, 'No se encontró la pregunta original.');
    if (question.escalationId)
      throw new AppError(409, 'Esta pregunta ya fue enviada al responsable.');
    return {
      conversationId: Number(assistant.conversationId),
      questionId: Number(question.id),
      question: String(question.content),
      topic: String(assistant.topic ?? 'GENERAL'),
    };
  },

  // Personas del rancho con alguno de los roles, primero las que tienen menos consultas pendientes.
  async candidates(access: ChatAccess, roles: ChatRole[], excludeUserId: number) {
    const members = roles.filter((role) => role !== 'Propietario');
    const found = await rows(
      `SELECT u.id userId,CONCAT(u.first_name,' ',u.last_name) name,
        (SELECT COUNT(*) FROM chat_escalations e WHERE e.assigned_user_id=u.id AND e.status='PENDING') pending
       FROM users u
       WHERE u.id<>? AND u.id IN (
         SELECT ? FROM DUAL WHERE ?
         UNION
         SELECT ou.user_id FROM organization_users ou
         JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=?
         JOIN user_roles ur ON ur.organization_user_id=ou.id
         JOIN roles ro ON ro.id=ur.role_id
         WHERE ou.organization_id=? AND ou.status='ACTIVE' AND ro.name IN (?)
       ) ORDER BY pending,u.id`,
      [
        excludeUserId,
        access.ownerUserId,
        roles.includes('Propietario') ? 1 : 0,
        access.ranchId,
        access.organizationId,
        members.length ? members : [''],
      ],
    );
    return found.map((candidate) => ({
      userId: Number(candidate.userId),
      name: String(candidate.name),
    }));
  },

  async escalate(
    access: ChatAccess,
    input: {
      conversationId: number;
      questionId: number;
      question: string;
      assignedUserId: number;
      askerName: string;
    },
  ) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [escalation] = await connection.execute<ResultSetHeader>(
        `INSERT INTO chat_escalations (conversation_id,question_message_id,assigned_user_id,status)
         VALUES (?,?,?,'PENDING')`,
        [input.conversationId, input.questionId, input.assignedUserId],
      );
      await connection.execute(
        "UPDATE chat_conversations SET status='ESCALATED' WHERE id=? AND status<>'CLOSED'",
        [input.conversationId],
      );
      await connection.execute(
        `INSERT INTO notifications (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
         VALUES (?,?,'Nueva consulta para responder',?,'RANCH_ACTIVITY','CHAT_ESCALATION',?)`,
        [
          input.assignedUserId,
          access.organizationId,
          `${input.askerName} preguntó en el Chat IA: "${input.question.slice(0, 180)}". Respóndela desde Chat IA.`,
          escalation.insertId,
        ],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  inbox(access: ChatAccess, userId: number) {
    return rows(
      `SELECT e.id,q.message_text question,e.status,r.message_text answer,
        e.assigned_at createdAt,e.answered_at answeredAt,
        CONCAT(au.first_name,' ',au.last_name) askedBy
       FROM chat_escalations e
       JOIN chat_conversations c ON c.id=e.conversation_id
       JOIN chat_messages q ON q.id=e.question_message_id
       JOIN users au ON au.id=c.user_id
       LEFT JOIN chat_messages r ON r.id=e.response_message_id
       WHERE c.ranch_id=? AND e.assigned_user_id=? AND e.status<>'CANCELLED'
       ORDER BY FIELD(e.status,'PENDING','ANSWERED'),e.assigned_at DESC LIMIT 100`,
      [access.ranchId, userId],
    );
  },

  async answer(access: ChatAccess, userId: number, escalationId: number, answer: string) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [found] = await connection.query<RowDataPacket[]>(
        `SELECT e.id,e.status,e.assigned_user_id assignedUserId,e.conversation_id conversationId,
          c.user_id askedBy,q.message_text question
         FROM chat_escalations e JOIN chat_conversations c ON c.id=e.conversation_id
         JOIN chat_messages q ON q.id=e.question_message_id
         WHERE e.id=? AND c.ranch_id=? FOR UPDATE`,
        [escalationId, access.ranchId],
      );
      const escalation = found[0];
      if (!escalation) throw new AppError(404, 'No se encontró la consulta.');
      if (Number(escalation.assignedUserId) !== userId)
        throw new AppError(403, 'Esta consulta está asignada a otra persona.');
      if (escalation.status !== 'PENDING')
        throw new AppError(409, 'Esta consulta ya fue respondida.');
      const [response] = await connection.execute<ResultSetHeader>(
        `INSERT INTO chat_messages (conversation_id,sender_user_id,sender_type,message_text) VALUES (?,?,'USER',?)`,
        [escalation.conversationId, userId, answer],
      );
      await connection.execute(
        "UPDATE chat_escalations SET status='ANSWERED',response_message_id=?,answered_at=NOW() WHERE id=?",
        [response.insertId, escalationId],
      );
      await connection.execute(
        `UPDATE chat_conversations SET status='OPEN' WHERE id=? AND status='ESCALATED'
         AND NOT EXISTS (SELECT 1 FROM chat_escalations e WHERE e.conversation_id=? AND e.status='PENDING')`,
        [escalation.conversationId, escalation.conversationId],
      );
      await connection.execute(
        `INSERT INTO notifications (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
         VALUES (?,?,'Respondieron tu consulta',?,'RANCH_ACTIVITY','CHAT_ESCALATION',?)`,
        [
          escalation.askedBy,
          access.organizationId,
          `Tu pregunta "${String(escalation.question).slice(0, 120)}" ya tiene respuesta en el Chat IA.`,
          escalationId,
        ],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async userName(userId: number) {
    const [user] = await rows(
      "SELECT CONCAT(first_name,' ',last_name) name FROM users WHERE id=? LIMIT 1",
      [userId],
    );
    return user ? String(user.name) : 'Un usuario';
  },
};
