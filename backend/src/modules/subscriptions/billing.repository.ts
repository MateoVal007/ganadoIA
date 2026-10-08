import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../../config/database.js';

const rows = async (sql: string, values: unknown[] = []) => {
  const [result] = await databasePool.query<RowDataPacket[]>(sql, values);
  return result;
};

export type LocalSubscriptionStatus =
  'TRIAL' | 'ACTIVE' | 'PAYMENT_PENDING' | 'PAYMENT_FAILED' | 'EXPIRED' | 'SUSPENDED' | 'CANCELLED';

export interface BillingOrganization {
  id: number;
  name: string;
  stripeCustomerId: string | null;
  ownerEmail: string;
  ownerName: string;
}

export interface StripeSubscriptionSnapshot {
  organizationId: number;
  stripeSubscriptionId: string;
  planCode: string;
  billingPeriod: 'MONTHLY' | 'ANNUAL' | 'TRIAL';
  startDate: Date;
  endDate: Date;
  nextBillingDate: Date | null;
  agreedPrice: number;
  status: LocalSubscriptionStatus;
  cancelAtPeriodEnd: boolean;
  cancelledAt: Date | null;
}

// Estados que representan la suscripción vigente de una organización.
const CURRENT_STATUSES = "('TRIAL','ACTIVE','PAYMENT_PENDING','PAYMENT_FAILED')";

/**
 * Una suscripción da acceso si está activa o en prueba. Las de Stripe se renuevan por webhook,
 * así que valen por su estado; las locales (prueba de 20 días) solo hasta su fecha de fin.
 * No hay planes gratuitos: una organización con suscripciones pero ninguna vigente queda
 * bloqueada hasta pagar (prueba terminada, cobro fallido, suspendida o cancelada).
 */
const VALID_SUBSCRIPTION = `s.status IN ('TRIAL','ACTIVE')
  AND (s.stripe_subscription_id IS NOT NULL OR s.end_date>NOW())`;
/** Condición SQL (alias s de subscriptions) de una suscripción que da acceso. */
export const VALID_SUBSCRIPTION_SQL = `(${VALID_SUBSCRIPTION})`;
const HAS_VALID = `EXISTS(SELECT 1 FROM subscriptions s WHERE s.organization_id=o.id AND ${VALID_SUBSCRIPTION})`;
const HAS_ANY = 'EXISTS(SELECT 1 FROM subscriptions s WHERE s.organization_id=o.id)';
/** Condición SQL (sobre el alias o de organizations) de una organización sin pago vigente. */
export const ORGANIZATION_LOCKED = `(NOT ${HAS_VALID} AND ${HAS_ANY})`;
/** Días que se conservan los datos de una organización sin pago antes de eliminarlos. */
export const PURGE_AFTER_DAYS = 30;

export interface OrganizationAccess {
  organizationId: number;
  organizationName: string;
  isOwner: boolean;
  locked: boolean;
  paymentLapsedAt: Date | null;
}

export const billingRepository = {
  async ownerOrganization(userId: number): Promise<BillingOrganization | null> {
    const [organization] = await rows(
      `SELECT o.id,o.name,o.stripe_customer_id stripeCustomerId,u.email ownerEmail,
        CONCAT_WS(' ',u.first_name,u.last_name) ownerName
       FROM organizations o JOIN users u ON u.id=o.owner_user_id
       WHERE o.owner_user_id=? AND o.status='ACTIVE' AND o.deleted_at IS NULL LIMIT 1`,
      [userId],
    );
    return organization ? (organization as BillingOrganization) : null;
  },

  async organizationIdByCustomer(customerId: string) {
    const [organization] = await rows(
      'SELECT id FROM organizations WHERE stripe_customer_id=? LIMIT 1',
      [customerId],
    );
    return organization ? Number(organization.id) : null;
  },

  async setCustomer(organizationId: number, customerId: string) {
    await databasePool.execute('UPDATE organizations SET stripe_customer_id=? WHERE id=?', [
      customerId,
      organizationId,
    ]);
  },

  async planByCode(code: string) {
    const [plan] = await rows(
      `SELECT id,code,name,monthly_price monthlyPrice,annual_price annualPrice
       FROM plans WHERE code=? AND status='ACTIVE' LIMIT 1`,
      [code.toUpperCase()],
    );
    return plan
      ? {
          id: Number(plan.id),
          code: String(plan.code),
          name: String(plan.name),
          monthlyPrice: Number(plan.monthlyPrice),
          annualPrice: Number(plan.annualPrice),
        }
      : null;
  },

  /** Planes tal como deben verse en el catálogo de Stripe (incluye los archivados). */
  async catalogPlans(planId?: number) {
    const plans = await rows(
      `SELECT id,code,name,description,monthly_price monthlyPrice,annual_price annualPrice,status
       FROM plans ${planId ? 'WHERE id=?' : ''}`,
      planId ? [planId] : [],
    );
    return plans.map((plan) => ({
      id: Number(plan.id),
      code: String(plan.code),
      name: String(plan.name),
      description: plan.description ? String(plan.description) : '',
      monthlyPrice: Number(plan.monthlyPrice),
      annualPrice: Number(plan.annualPrice),
      active: plan.status === 'ACTIVE',
    }));
  },

  /** Suscripción vigente sin importar si nació en Stripe o en la prueba creada al registrarse. */
  async currentSubscription(organizationId: number) {
    const [subscription] = await rows(
      `SELECT s.id,s.status,s.end_date endDate,s.stripe_subscription_id stripeSubscriptionId,
        LOWER(p.code) planCode
       FROM subscriptions s JOIN plans p ON p.id=s.plan_id
       WHERE s.organization_id=? AND s.status IN ${CURRENT_STATUSES}
       ORDER BY FIELD(s.status,'ACTIVE','TRIAL','PAYMENT_FAILED','PAYMENT_PENDING'),s.id DESC LIMIT 1`,
      [organizationId],
    );
    return subscription
      ? {
          id: Number(subscription.id),
          status: String(subscription.status) as LocalSubscriptionStatus,
          endDate: subscription.endDate ? new Date(subscription.endDate) : null,
          stripeSubscriptionId: subscription.stripeSubscriptionId
            ? String(subscription.stripeSubscriptionId)
            : null,
          planCode: String(subscription.planCode),
        }
      : null;
  },

  async stripeSubscriptionIds(organizationId: number) {
    const result = await rows(
      `SELECT stripe_subscription_id id FROM subscriptions
       WHERE organization_id=? AND stripe_subscription_id IS NOT NULL AND status IN ${CURRENT_STATUSES}`,
      [organizationId],
    );
    return result.map((row) => String(row.id));
  },

  /** Refleja en la base local el estado que Stripe reporta para una suscripción. */
  async upsertStripeSubscription(snapshot: StripeSubscriptionSnapshot) {
    const plan = await this.planByCode(snapshot.planCode);
    if (!plan) throw new Error(`Plan ${snapshot.planCode} no encontrado al sincronizar Stripe.`);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      // Serializa la respuesta del pago y el webhook para evitar inserciones simultáneas.
      await connection.query('SELECT id FROM organizations WHERE id=? FOR UPDATE', [
        snapshot.organizationId,
      ]);
      const values = [
        plan.id,
        snapshot.billingPeriod,
        snapshot.startDate,
        snapshot.endDate,
        snapshot.nextBillingDate,
        snapshot.agreedPrice,
        snapshot.cancelAtPeriodEnd ? 0 : 1,
        snapshot.cancelAtPeriodEnd ? 1 : 0,
        snapshot.status,
        snapshot.cancelledAt,
      ];
      const [existing] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM subscriptions WHERE stripe_subscription_id=? LIMIT 1 FOR UPDATE',
        [snapshot.stripeSubscriptionId],
      );
      let subscriptionId = Number(existing[0]?.id);
      if (subscriptionId) {
        await connection.execute(
          `UPDATE subscriptions SET plan_id=?,billing_period=?,start_date=?,end_date=?,next_billing_date=?,
            agreed_price=?,currency='USD',auto_renew=?,cancel_at_period_end=?,status=?,cancelled_at=?
           WHERE id=?`,
          [...values, subscriptionId],
        );
      } else {
        const [inserted] = await connection.execute<ResultSetHeader>(
          `INSERT INTO subscriptions (plan_id,billing_period,start_date,end_date,next_billing_date,agreed_price,
            currency,auto_renew,cancel_at_period_end,status,cancelled_at,organization_id,stripe_subscription_id)
           VALUES (?,?,?,?,?,?,'USD',?,?,?,?,?,?)`,
          [...values, snapshot.organizationId, snapshot.stripeSubscriptionId],
        );
        subscriptionId = inserted.insertId;
      }
      // Una suscripción de Stripe en curso reemplaza a la prueba local o a planes anteriores.
      if (['TRIAL', 'ACTIVE', 'PAYMENT_FAILED'].includes(snapshot.status))
        await connection.execute(
          `UPDATE subscriptions SET status='CANCELLED',cancelled_at=NOW()
           WHERE organization_id=? AND id<>? AND status IN ${CURRENT_STATUSES}`,
          [snapshot.organizationId, subscriptionId],
        );
      await connection.commit();
      return subscriptionId;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async subscriptionIdByStripeId(stripeSubscriptionId: string) {
    const [subscription] = await rows(
      'SELECT id,organization_id organizationId FROM subscriptions WHERE stripe_subscription_id=? LIMIT 1',
      [stripeSubscriptionId],
    );
    return subscription
      ? { id: Number(subscription.id), organizationId: Number(subscription.organizationId) }
      : null;
  },

  /** Registra un cobro de Stripe una sola vez por factura. */
  async recordPayment(input: {
    subscriptionId: number;
    organizationId: number;
    invoiceId: string;
    amount: number;
    currency: string;
    paidAt: Date | null;
    status: 'APPROVED' | 'REJECTED';
    failureReason?: string | null;
    isSimulation: boolean;
  }) {
    await databasePool.execute(
      `INSERT INTO payments (subscription_id,organization_id,provider,external_transaction_id,amount,currency,
        payment_date,status,is_simulation,failure_reason)
       VALUES (?,?,'STRIPE',?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE status=IF(status='APPROVED',status,VALUES(status)),
        payment_date=COALESCE(VALUES(payment_date),payment_date),failure_reason=VALUES(failure_reason)`,
      [
        input.subscriptionId,
        input.organizationId,
        input.invoiceId,
        input.amount,
        input.currency,
        input.paidAt,
        input.status,
        input.isSimulation ? 1 : 0,
        input.failureReason ?? null,
      ],
    );
  },

  async eventProcessed(eventId: string) {
    const [event] = await rows('SELECT id FROM stripe_events WHERE id=? LIMIT 1', [eventId]);
    return Boolean(event);
  },

  async markEventProcessed(eventId: string, type: string) {
    await databasePool.execute('INSERT IGNORE INTO stripe_events (id,type) VALUES (?,?)', [
      eventId,
      type,
    ]);
  },

  /** Organizaciones del usuario (propia o como colaborador) y si su suscripción está vencida. */
  async accessByUser(userId: number): Promise<OrganizationAccess[]> {
    const result = await rows(
      `SELECT o.id organizationId,o.name organizationName,o.owner_user_id=? isOwner,
        o.payment_lapsed_at paymentLapsedAt,${ORGANIZATION_LOCKED} locked
       FROM organizations o
       WHERE o.status='ACTIVE' AND o.deleted_at IS NULL AND (o.owner_user_id=? OR EXISTS (
         SELECT 1 FROM organization_users ou
         WHERE ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
       ))`,
      [userId, userId, userId],
    );
    return result.map((row) => ({
      organizationId: Number(row.organizationId),
      organizationName: String(row.organizationName),
      isOwner: Boolean(row.isOwner),
      locked: Boolean(row.locked),
      paymentLapsedAt: row.paymentLapsedAt ? new Date(row.paymentLapsedAt) : null,
    }));
  },

  /** Última suscripción de la organización: es la que el propietario debe renovar. */
  async latestLapsed(organizationId: number) {
    const [subscription] = await rows(
      `SELECT s.id,s.status,s.end_date endDate,s.billing_period billingPeriod,
        s.stripe_subscription_id stripeSubscriptionId,LOWER(p.code) planCode,p.name planName
       FROM subscriptions s JOIN plans p ON p.id=s.plan_id
       WHERE s.organization_id=? AND s.status<>'PAYMENT_PENDING'
       ORDER BY s.id DESC LIMIT 1`,
      [organizationId],
    );
    return subscription
      ? {
          id: Number(subscription.id),
          status: String(subscription.status) as LocalSubscriptionStatus,
          endDate: subscription.endDate ? new Date(subscription.endDate) : null,
          billingPeriod: String(subscription.billingPeriod),
          stripeSubscriptionId: subscription.stripeSubscriptionId
            ? String(subscription.stripeSubscriptionId)
            : null,
          planCode: String(subscription.planCode),
          planName: String(subscription.planName),
        }
      : null;
  },

  /** Registra desde cuándo la organización no tiene pago (inicio del plazo de eliminación). */
  async markLapsed(organizationId: number) {
    await databasePool.execute(
      'UPDATE organizations SET payment_lapsed_at=NOW() WHERE id=? AND payment_lapsed_at IS NULL',
      [organizationId],
    );
    const [row] = await rows('SELECT payment_lapsed_at lapsedAt FROM organizations WHERE id=?', [
      organizationId,
    ]);
    return row?.lapsedAt ? new Date(row.lapsedAt) : new Date();
  },

  async ranchOrganization(ranchId: number) {
    const [ranch] = await rows('SELECT organization_id organizationId FROM ranches WHERE id=? LIMIT 1', [
      ranchId,
    ]);
    return ranch ? Number(ranch.organizationId) : null;
  },
};
