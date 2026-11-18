import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { AppError } from '../middleware/error-handler.js';
import bcrypt from 'bcrypt';
import { currencyForCountry, currencyService } from '../services/currency.service.js';

async function requireAdmin(userId: number) {
  const [rows] = await databasePool.query<RowDataPacket[]>(
    "SELECT id FROM platform_admins WHERE user_id=? AND admin_type<>'SUPPORT' AND is_active=1 LIMIT 1",
    [userId],
  );
  if (!rows[0]) throw new AppError(403, 'No tienes acceso al panel administrativo.');
}

export const platformAdminRepository = {
  /** Administrador de plataforma activo (no agente de soporte). */
  async isActiveAdmin(userId: number) {
    const [rows] = await databasePool.query<RowDataPacket[]>(
      "SELECT id FROM platform_admins WHERE user_id=? AND admin_type<>'SUPPORT' AND is_active=1 LIMIT 1",
      [userId],
    );
    return Boolean(rows[0]);
  },

  async data(userId: number) {
    await requireAdmin(userId);
    const [clients, plans, subscriptions, payments, tickets, supportAgents] = await Promise.all([
      databasePool.query<RowDataPacket[]>(
        `SELECT o.id organizationId,o.name organization,o.country,o.city,o.status organizationStatus,
         o.created_at registeredAt,u.id ownerId,CONCAT(u.first_name,' ',u.last_name) owner,u.email,u.profile_image_data profileImageData,
         u.updated_at lastAccess,p.name plan,p.code planCode,s.status subscriptionStatus,s.end_date endDate,
         COALESCE((SELECT MAX(pl.limit_value) FROM plan_limits pl WHERE pl.plan_id=p.id AND pl.limit_code='MEMBERS'),0) memberLimit,
         (SELECT COUNT(DISTINCT ou.user_id) FROM organization_users ou
          WHERE ou.organization_id=o.id AND ou.user_id<>o.owner_user_id AND ou.status='ACTIVE') membersUsed,
         (SELECT COUNT(*) FROM ranches r WHERE r.organization_id=o.id AND r.status='ACTIVE') ranches,
         (SELECT COUNT(*) FROM animals a JOIN ranches r ON r.id=a.ranch_id
          WHERE r.organization_id=o.id AND r.status='ACTIVE' AND a.animal_status='ACTIVE' AND a.deleted_at IS NULL) animals
         FROM organizations o JOIN users u ON u.id=o.owner_user_id
         LEFT JOIN subscriptions s ON s.id=(SELECT sx.id FROM subscriptions sx WHERE sx.organization_id=o.id ORDER BY FIELD(sx.status,'ACTIVE','TRIAL','PAYMENT_PENDING','EXPIRED','CANCELLED'),sx.id DESC LIMIT 1)
         LEFT JOIN plans p ON p.id=s.plan_id
         WHERE o.deleted_at IS NULL ORDER BY o.created_at DESC`,
      ),
      databasePool.query<RowDataPacket[]>(
        `SELECT p.id,p.code,p.name,p.description,p.monthly_price monthlyPrice,p.annual_price annualPrice,
         p.currency,p.trial_days trialDays,p.is_recommended recommended,p.status,
         p.card_color cardColor,p.card_metallic cardMetallic,
         JSON_OBJECTAGG(pl.limit_code,pl.limit_value) limits
         FROM plans p LEFT JOIN plan_limits pl ON pl.plan_id=p.id GROUP BY p.id ORDER BY p.monthly_price`,
      ),
      databasePool.query<RowDataPacket[]>(
        `SELECT s.id,CONCAT(u.first_name,' ',u.last_name) owner,o.name organization,p.name plan,
         s.start_date startDate,s.end_date endDate,s.status,s.billing_period billingPeriod
         FROM subscriptions s JOIN organizations o ON o.id=s.organization_id JOIN users u ON u.id=o.owner_user_id
         JOIN plans p ON p.id=s.plan_id ORDER BY s.created_at DESC`,
      ),
      databasePool.query<RowDataPacket[]>(
        `SELECT py.id,py.external_transaction_id transactionId,CONCAT(u.first_name,' ',u.last_name) owner,
         o.name organization,p.name plan,py.payment_date paymentDate,py.provider,py.amount,py.currency,py.status
         FROM payments py JOIN organizations o ON o.id=py.organization_id JOIN users u ON u.id=o.owner_user_id
         JOIN subscriptions s ON s.id=py.subscription_id JOIN plans p ON p.id=s.plan_id ORDER BY py.created_at DESC`,
      ),
      databasePool.query<RowDataPacket[]>(
        `SELECT st.id,st.ticket_number ticketNumber,CONCAT(u.first_name,' ',u.last_name) owner,o.name organization,
         st.subject,st.priority,st.status,st.created_at createdAt
         FROM support_tickets st JOIN organizations o ON o.id=st.organization_id JOIN users u ON u.id=st.created_by
         ORDER BY st.created_at DESC`,
      ),
      databasePool.query<RowDataPacket[]>(
        `SELECT pa.id,u.id userId,CONCAT(u.first_name,' ',u.last_name) name,u.email,u.status,pa.is_active active,
         COUNT(DISTINCT CASE WHEN st.status NOT IN ('RESOLVED','CLOSED') THEN st.id END) activeCases
         FROM platform_admins pa JOIN users u ON u.id=pa.user_id
         LEFT JOIN support_tickets st ON st.assigned_platform_admin_id=pa.id
         WHERE pa.admin_type='SUPPORT' GROUP BY pa.id,u.id ORDER BY pa.created_at DESC`,
      ),
    ]);
    // Ganancias de cada propietario: se registran en su moneda local y aquí se expresan en USD.
    const [totals] = await databasePool.query<RowDataPacket[]>(
      `SELECT organization_id organizationId,currency,
       SUM(CASE WHEN transaction_type='INCOME' THEN amount ELSE 0 END) income,
       SUM(CASE WHEN transaction_type='EXPENSE' THEN amount ELSE 0 END) expense
       FROM financial_transactions GROUP BY organization_id,currency`,
    );
    const usd = new Map<number, { incomeUsd: number; expenseUsd: number }>();
    for (const row of totals) {
      const current = usd.get(Number(row.organizationId)) ?? { incomeUsd: 0, expenseUsd: 0 };
      current.incomeUsd += await currencyService.toUsd(Number(row.income), String(row.currency));
      current.expenseUsd += await currencyService.toUsd(Number(row.expense), String(row.currency));
      usd.set(Number(row.organizationId), current);
    }
    const round = (value: number) => Math.round(value * 100) / 100;
    return {
      clients: clients[0].map((client) => {
        const money = usd.get(Number(client.organizationId)) ?? { incomeUsd: 0, expenseUsd: 0 };
        return {
          ...client,
          localCurrency: currencyForCountry(String(client.country ?? '')),
          incomeUsd: round(money.incomeUsd),
          expenseUsd: round(money.expenseUsd),
          profitUsd: round(money.incomeUsd - money.expenseUsd),
        };
      }),
      plans: plans[0],
      subscriptions: subscriptions[0],
      // El administrador ve todo en USD: cada pago se convierte desde la moneda en que se cobró.
      payments: await Promise.all(
        payments[0].map(async (payment) => ({
          ...payment,
          amountUsd: round(
            await currencyService.toUsd(Number(payment.amount), String(payment.currency)),
          ),
        })),
      ),
      tickets: tickets[0],
      supportAgents: supportAgents[0],
    };
  },

  async createSupportAgent(
    userId: number,
    input: { firstName: string; lastName: string; email: string; password: string },
  ) {
    await requireAdmin(userId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const passwordHash = await bcrypt.hash(input.password, 12);
      const [user] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (first_name,last_name,email,password_hash,email_verified_at,must_change_password,onboarding_completed,status)
         VALUES (?,?,?,?,NOW(),1,1,'ACTIVE')`,
        [input.firstName, input.lastName, input.email.toLowerCase(), passwordHash],
      );
      await connection.execute(
        "INSERT INTO platform_admins (user_id,admin_type,is_active) VALUES (?,'SUPPORT',1)",
        [user.insertId],
      );
      await connection.commit();
      return { message: 'Cuenta de soporte creada. Deberá cambiar su contraseña al ingresar.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async savePlan(
    userId: number,
    planId: number | null,
    input: {
      code: string;
      name: string;
      description?: string;
      monthlyPrice: number;
      annualPrice: number;
      currency: string;
      trialDays: number;
      recommended: boolean;
      cardColor: string;
      cardMetallic: boolean;
      limits: Record<string, number>;
    },
  ) {
    await requireAdmin(userId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      let id = planId;
      let previousCode: string | null = null;
      if (id) {
        const [previous] = await connection.query<RowDataPacket[]>(
          'SELECT code FROM plans WHERE id=? FOR UPDATE',
          [id],
        );
        previousCode = previous[0] ? String(previous[0].code) : null;
        const [result] = await connection.execute<ResultSetHeader>(
          `UPDATE plans SET code=?,name=?,description=?,monthly_price=?,annual_price=?,currency=?,trial_days=?,is_recommended=?,card_color=?,card_metallic=? WHERE id=?`,
          [
            input.code,
            input.name,
            input.description ?? null,
            input.monthlyPrice,
            input.annualPrice,
            'USD',
            input.trialDays,
            input.recommended,
            input.cardColor,
            input.cardMetallic,
            id,
          ],
        );
        if (!result.affectedRows) throw new AppError(404, 'Plan no encontrado.');
      } else {
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO plans (code,name,description,monthly_price,annual_price,currency,trial_days,is_recommended,card_color,card_metallic,status) VALUES (?,?,?,?,?,?,?,?,?,?,'ACTIVE')`,
          [
            input.code,
            input.name,
            input.description ?? null,
            input.monthlyPrice,
            input.annualPrice,
            'USD',
            input.trialDays,
            input.recommended,
            input.cardColor,
            input.cardMetallic,
          ],
        );
        id = result.insertId;
      }
      for (const [code, value] of Object.entries(input.limits)) {
        await connection.execute(
          'INSERT INTO plan_limits (plan_id,limit_code,limit_value) VALUES (?,?,?) ON DUPLICATE KEY UPDATE limit_value=VALUES(limit_value)',
          [id, code, value],
        );
      }
      await connection.commit();
      return {
        id,
        previousCode,
        message: planId ? 'Plan actualizado correctamente.' : 'Plan creado correctamente.',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  /**
   * Elimina el plan. Si alguna organización lo contrató alguna vez, se conserva archivado para no
   * perder su historial de pagos, pero deja de ofrecerse en la web y en la app.
   */
  async archivePlan(userId: number, planId: number) {
    await requireAdmin(userId);
    const [plan] = await databasePool.query<RowDataPacket[]>('SELECT code FROM plans WHERE id=?', [
      planId,
    ]);
    if (!plan[0]) throw new AppError(404, 'Plan no encontrado.');
    const code = String(plan[0].code);
    const [used] = await databasePool.query<RowDataPacket[]>(
      'SELECT 1 FROM subscriptions WHERE plan_id=? LIMIT 1',
      [planId],
    );
    if (used[0]) {
      const [result] = await databasePool.execute<ResultSetHeader>(
        "UPDATE plans SET status='ARCHIVED',is_recommended=0 WHERE id=?",
        [planId],
      );
      if (!result.affectedRows) throw new AppError(404, 'Plan no encontrado.');
      return {
        code,
        message: 'El plan tiene suscripciones registradas: se archivó y ya no se ofrece a clientes.',
      };
    }
    const [result] = await databasePool.execute<ResultSetHeader>('DELETE FROM plans WHERE id=?', [
      planId,
    ]);
    if (!result.affectedRows) throw new AppError(404, 'Plan no encontrado.');
    return { code, message: 'Plan eliminado correctamente.' };
  },

  async restorePlan(userId: number, planId: number) {
    await requireAdmin(userId);
    const [result] = await databasePool.execute<ResultSetHeader>(
      "UPDATE plans SET status='ACTIVE' WHERE id=?",
      [planId],
    );
    if (!result.affectedRows) throw new AppError(404, 'Plan no encontrado.');
    return { message: 'Plan publicado nuevamente.' };
  },
};
