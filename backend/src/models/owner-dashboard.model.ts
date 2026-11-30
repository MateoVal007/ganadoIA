import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { chatRepository } from './chat.model.js';
import { env } from '../config/env.js';
import { exchangeRates } from '../infrastructure/exchange-rates.js';
import { feedingConsumptionModel } from './feeding-consumption.model.js';
import { assertZoneAvailable } from './animal-validation.model.js';
import { allocateAnimalCodes } from './animal-code.model.js';
import { activeAnimals, assertWithinLimit, planLimits } from './plan-limits.model.js';

const rows = async (sql: string, values: unknown[] = []) => {
  const [result] = await databasePool.query<RowDataPacket[]>(sql, values);
  return result;
};
export class OwnerDataError extends Error {
  /** 409 por defecto (conflicto de datos); 403 cuando el usuario no tiene permiso. */
  constructor(
    message: string,
    public readonly statusCode: 403 | 409 = 409,
  ) {
    super(message);
  }
}

export const ownerDashboardRepository = {
  notifications(userId: number) {
    return rows(
      `SELECT id,title,body,notification_type type,is_read isRead,created_at createdAt
       FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50`,
      [userId],
    );
  },
  async plans(country?: string) {
    const plans = await rows(`SELECT p.id, LOWER(p.code) code, p.name, p.description,
      p.monthly_price price, p.annual_price annualPrice, p.currency,
      p.trial_days trialDays, p.is_recommended popular,
      p.card_color cardColor, p.card_metallic cardMetallic,
      JSON_OBJECTAGG(pl.limit_code, pl.limit_value) limits
      FROM plans p LEFT JOIN plan_limits pl ON pl.plan_id=p.id
      WHERE p.status='ACTIVE' GROUP BY p.id ORDER BY p.monthly_price`);
    const quote = await exchangeRates.quote(country);
    return plans.map((plan) => ({
      ...plan,
      priceUsd: Number(plan.price),
      annualPriceUsd: Number(plan.annualPrice),
      price: Number((Number(plan.price) * quote.rate).toFixed(2)),
      annualPrice: Number((Number(plan.annualPrice) * quote.rate).toFixed(2)),
      currency: quote.currency,
      country: quote.country,
      exchangeRate: quote.rate,
    }));
  },

  async data(userId: number, selectedRanchId?: number, lockedOrganizationIds: number[] = []) {
    // Invitaciones, ranchos y razas no dependen entre sí: se piden a la vez.
    const [pendingInvitations, allRanches, breeds] = await Promise.all([
      rows(
        `SELECT i.id,o.name organizationName,r.name ranchName,ro.name role,i.expires_at expiresAt
       FROM invitations i
       JOIN users u ON LOWER(u.email)=LOWER(i.email) AND u.id=?
       JOIN organization_users ou ON ou.organization_id=i.organization_id
         AND ou.user_id=u.id AND ou.status='INVITED'
       JOIN organizations o ON o.id=i.organization_id
       LEFT JOIN ranches r ON r.id=i.ranch_id
       LEFT JOIN roles ro ON ro.id=i.requested_role_id
       WHERE i.status='PENDING' AND i.expires_at>NOW()
       ORDER BY i.created_at DESC`,
        [userId],
      ),
      rows(
        `SELECT o.id organizationId, o.name organizationName,o.owner_user_id ownerUserId,
      o.country organizationCountry,
      CONCAT(owner.first_name,' ',owner.last_name) ownerName,
      r.id ranchId, r.name ranchName, r.country, r.department, r.city,
      r.surface_hectares surface, r.production_type productionType
      FROM organizations o JOIN users owner ON owner.id=o.owner_user_id
      JOIN ranches r ON r.organization_id=o.id AND r.status='ACTIVE'
      WHERE o.status='ACTIVE' AND r.deleted_at IS NULL AND (
        o.owner_user_id=? OR EXISTS (
          SELECT 1 FROM organization_users ou
          JOIN user_ranches ur ON ur.organization_user_id=ou.id AND ur.ranch_id=r.id
          WHERE ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
        )
      ) ORDER BY r.id ASC`,
        [userId, userId],
      ),
      rows('SELECT id,name FROM breeds WHERE is_active=1 ORDER BY name'),
    ]);
    // Los ranchos de organizaciones con la suscripción vencida no se muestran a sus colaboradores.
    const ranches = allRanches.filter(
      (ranch) => !lockedOrganizationIds.includes(Number(ranch.organizationId)),
    );
    const current = selectedRanchId
      ? (ranches.find((ranch) => Number(ranch.ranchId) === selectedRanchId) ?? ranches[0])
      : ranches[0];
    if (!current)
      return {
        context: null,
        ranches,
        breeds,
        animals: [],
        zones: [],
        weights: [],
        movements: [],
        treatments: [],
        vaccinations: [],
        inventory: [],
        finances: [],
        notifications: [],
        collaborators: [],
        vaccines: [],
        vaccineCatalog: [],
        financialCategories: [],
        fieldReports: [],
        feedingPlans: [],
        feedingRecords: [],
        pendingInvitations,
        subscription: null,
      };
    const organizationId = Number(current.organizationId);
    const ranchId = Number(current.ranchId);
    const { role } = await chatRepository.access(userId, ranchId);
    const manager = role === 'Propietario' || role === 'Co-Propietario';
    const canReadFinances = manager || role === 'Socio';
    // Mantenimiento automático (consumo diario de alimentación y cierre de tratamientos vencidos):
    // las dos tareas tocan tablas distintas y corren a la vez.
    const maintenance = Promise.all([
      // Descuenta del inventario los días de alimentación transcurridos desde la última consulta.
      feedingConsumptionModel
        .processDue(ranchId)
        .catch((error) => console.error('No se pudo registrar el consumo de alimentación:', error)),
      // Al llegar la fecha prevista el tratamiento queda cerrado de forma persistente.
      databasePool.query<ResultSetHeader>(
        `UPDATE treatments t JOIN animals a ON a.id=t.animal_id
       SET t.treatment_status='COMPLETED',t.actual_end_date=t.expected_end_date
       WHERE a.ranch_id=? AND t.treatment_status NOT IN ('COMPLETED','CANCELLED')
         AND t.expected_end_date IS NOT NULL AND t.expected_end_date<=CURRENT_DATE`,
        [ranchId],
      ),
    ]);
    // Lecturas que no dependen del mantenimiento: arrancan ya, en paralelo con él.
    const independentReads = Promise.all([
      rows(
        `SELECT aw.id,a.id animalId,a.code,a.ear_tag earTag,aw.weight_kg weight,aw.weighing_date weighingDate,
              aw.method,aw.registered_by createdBy,CONCAT(u.first_name,' ',u.last_name) responsible
              FROM animal_weights aw JOIN animals a ON a.id=aw.animal_id JOIN users u ON u.id=aw.registered_by
              WHERE a.ranch_id=? ORDER BY aw.weighing_date DESC,aw.id DESC`,
        [ranchId],
      ),
      rows(
        `SELECT am.id,a.id animalId,a.code,a.ear_tag earTag,b.name breed,oz.name origin,dz.name destination,
              am.origin_zone_id originZoneId,am.destination_zone_id destinationZoneId,
              am.movement_date movementDate,am.reason,am.movement_type movementType
              FROM animal_movements am JOIN animals a ON a.id=am.animal_id
              LEFT JOIN breeds b ON b.id=a.breed_id
              LEFT JOIN zones oz ON oz.id=am.origin_zone_id LEFT JOIN zones dz ON dz.id=am.destination_zone_id
              WHERE a.ranch_id=? ORDER BY am.movement_date DESC,am.id DESC`,
        [ranchId],
      ),
      rows(
        `SELECT va.id,a.code,v.name vaccine,va.application_date applicationDate,
              va.next_dose_date nextDoseDate,va.dose,va.dose_unit doseUnit,va.application_route route,
              va.observations,va.completion_status completionStatus,va.completed_at completedAt,
              va.veterinarian_id createdBy,va.updated_at updatedAt
              FROM vaccinations va JOIN animals a ON a.id=va.animal_id JOIN vaccines v ON v.id=va.vaccine_id
              WHERE a.ranch_id=? ORDER BY va.updated_at DESC,va.id DESC`,
        [ranchId],
      ),
      canReadFinances ? rows(
        `SELECT ft.id,fc.name category,ft.transaction_type type,ft.amount,ft.currency,
              ft.transaction_date transactionDate,ft.description,ft.registered_by createdBy
              FROM financial_transactions ft JOIN financial_categories fc ON fc.id=ft.category_id
              WHERE ft.organization_id=? AND (ft.ranch_id=? OR ft.ranch_id IS NULL)
              ORDER BY ft.transaction_date DESC LIMIT 100`,
        [organizationId, ranchId],
      ) : [],
      manager ? rows(
        `SELECT ou.id,ou.user_id userId,CONCAT(u.first_name,' ',u.last_name) name,u.email,u.profile_image_data profileImageData,
              COALESCE(GROUP_CONCAT(DISTINCT ro.name),'Colaborador') role,
              CASE WHEN u.email_verified_at IS NULL THEN 'PENDING' ELSE ou.status END status,
              u.updated_at lastAccess
              FROM organization_users ou JOIN users u ON u.id=ou.user_id
              LEFT JOIN user_roles ur ON ur.organization_user_id=ou.id LEFT JOIN roles ro ON ro.id=ur.role_id
              WHERE ou.organization_id=? AND ou.status IN ('ACTIVE','INVITED')
              GROUP BY ou.id ORDER BY FIELD(ou.status,'INVITED','ACTIVE'),u.first_name`,
        [organizationId],
      ) : [],
      rows(
        `SELECT s.id,p.name plan,p.code planCode,p.card_color cardColor,p.card_metallic cardMetallic,
              s.billing_period billingPeriod,s.start_date startDate,
              s.end_date endDate,s.next_billing_date nextBillingDate,s.currency,s.status,
              s.cancel_at_period_end cancelAtPeriodEnd,s.stripe_subscription_id IS NOT NULL managedByStripe,
              JSON_OBJECTAGG(pl.limit_code,pl.limit_value) limits
              FROM subscriptions s JOIN plans p ON p.id=s.plan_id LEFT JOIN plan_limits pl ON pl.plan_id=p.id
              WHERE s.organization_id=? AND s.status IN ('TRIAL','ACTIVE','PAYMENT_FAILED') GROUP BY s.id ORDER BY s.id DESC LIMIT 1`,
        [organizationId],
      ),
      rows(
        'SELECT id,name,recommended_dose recommendedDose,dose_unit doseUnit,application_route route FROM vaccines WHERE organization_id=? AND is_active=1 ORDER BY name',
        [organizationId],
      ),
      rows('SELECT id,name FROM vaccine_catalog WHERE is_active=1 ORDER BY name'),
      canReadFinances ? rows(
        'SELECT id,name,category_type type FROM financial_categories WHERE organization_id=? AND is_active=1 ORDER BY category_type,name',
        [organizationId],
      ) : [],
      rows(
        `SELECT fr.id,fr.description,fr.image_data imageData,fr.created_at createdAt,fr.submitted_by createdBy,CONCAT(u.first_name,' ',u.last_name) author FROM field_reports fr JOIN users u ON u.id=fr.submitted_by WHERE fr.ranch_id=? ORDER BY fr.created_at DESC LIMIT 100`,
        [ranchId],
      ),
    ]);
    // Lecturas que reflejan el mantenimiento (inventario, alimentación, tratamientos, avisos):
    // esperan a que termine para devolver los datos ya actualizados, como antes.
    const dependentReads = maintenance.then(() =>
      Promise.all([
        rows(
          `SELECT a.id, a.code, a.ear_tag earTag, a.sex,
                b.name breed, a.birth_date birthDate, a.estimated_value estimatedValue,
                a.health_status healthStatus,a.created_by createdBy,z.name zone,a.current_zone_id zoneId,
                (SELECT fp.id FROM feeding_assignments fa JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
                WHERE fa.zone_id=a.current_zone_id AND fa.status='ACTIVE' AND fp.status IN ('ACTIVE','PAUSED') ORDER BY fa.id DESC LIMIT 1) feedingPlanId,
                (SELECT fp.name FROM feeding_assignments fa JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
                WHERE fa.zone_id=a.current_zone_id AND fa.status='ACTIVE' AND fp.status IN ('ACTIVE','PAUSED') ORDER BY fa.id DESC LIMIT 1) feedingPlan,
                (SELECT aw.weight_kg FROM animal_weights aw WHERE aw.animal_id=a.id ORDER BY aw.weighing_date DESC,aw.id DESC LIMIT 1) weight
                FROM animals a LEFT JOIN breeds b ON b.id=a.breed_id LEFT JOIN zones z ON z.id=a.current_zone_id
                WHERE a.ranch_id=? AND a.deleted_at IS NULL AND a.animal_status='ACTIVE' ORDER BY a.code`,
          [ranchId],
        ),
        rows(
          `SELECT z.id,z.name,z.zone_type zoneType,z.capacity,z.description,z.created_by createdBy,COUNT(a.id) occupancy,
                (SELECT fp.id FROM feeding_assignments fa JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
                WHERE fa.zone_id=z.id AND fa.status='ACTIVE' AND fp.status IN ('ACTIVE','PAUSED') ORDER BY fa.id DESC LIMIT 1) feedingPlanId,
                (SELECT fp.name FROM feeding_assignments fa JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
                WHERE fa.zone_id=z.id AND fa.status='ACTIVE' AND fp.status IN ('ACTIVE','PAUSED') ORDER BY fa.id DESC LIMIT 1) feedingPlan
                FROM zones z LEFT JOIN animals a ON a.current_zone_id=z.id AND a.animal_status='ACTIVE'
                WHERE z.ranch_id=? AND z.status='ACTIVE' GROUP BY z.id ORDER BY z.id`,
          [ranchId],
        ),
        rows(
          `SELECT t.id,a.id animalId,a.code,a.ear_tag earTag,a.sex,b.name breed,
                a.birth_date birthDate,z.name zone,t.name,t.description,t.observations,
                t.start_date startDate,
                t.expected_end_date expectedEndDate,t.actual_end_date actualEndDate,
                CASE
                  WHEN t.treatment_status NOT IN ('COMPLETED','CANCELLED')
                    AND t.expected_end_date IS NOT NULL AND t.expected_end_date<=CURRENT_DATE
                  THEN 'COMPLETED'
                  ELSE t.treatment_status
                END status,t.veterinarian_id createdBy,t.updated_at updatedAt
                FROM treatments t JOIN animals a ON a.id=t.animal_id
                LEFT JOIN breeds b ON b.id=a.breed_id LEFT JOIN zones z ON z.id=a.current_zone_id
                WHERE a.ranch_id=? ORDER BY t.updated_at DESC,t.id DESC`,
          [ranchId],
        ),
        rows(
          `SELECT i.id,i.item_code code,i.name,CASE WHEN i.category='OTHER' THEN COALESCE(i.custom_category,'Otro') ELSE i.category END category,i.unit,i.minimum_stock minimumStock,
                i.unit_cost unitCost,i.description,i.created_by createdBy,COALESCE(SUM(b.quantity),0) quantity,MIN(b.expiration_date) expirationDate
                FROM inventory_items i LEFT JOIN inventory_batches b ON b.inventory_item_id=i.id
                LEFT JOIN warehouses w ON w.id=b.warehouse_id
                WHERE i.organization_id=? AND i.is_active=1 AND (w.ranch_id=? OR b.id IS NULL)
                GROUP BY i.id ORDER BY i.item_code`,
          [organizationId, ranchId],
        ),
        rows(
          `SELECT id,title,body,notification_type type,is_read isRead,created_at createdAt
                FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50`,
          [userId],
        ),
        rows(
          `SELECT fp.id,fp.name,fp.description,fp.objective,fp.start_date startDate,fp.end_date endDate,fp.status,fp.created_by createdBy,
                 (SELECT JSON_ARRAYAGG(JSON_OBJECT('inventoryItemId',fpi.inventory_item_id,'name',i.name,'unit',i.unit,
                   'dailyQuantity',fpi.daily_quantity_per_animal,'unitCost',i.unit_cost))
                  FROM feeding_plan_items fpi JOIN inventory_items i ON i.id=fpi.inventory_item_id
                  WHERE fpi.feeding_plan_id=fp.id) items,
                 (SELECT JSON_ARRAYAGG(JSON_OBJECT('zoneId',z.id,'name',z.name,'headcount',
                   (SELECT COUNT(*) FROM animals a WHERE a.current_zone_id=z.id AND a.animal_status='ACTIVE' AND a.deleted_at IS NULL)))
                  FROM feeding_assignments zfa JOIN zones z ON z.id=zfa.zone_id
                  WHERE zfa.feeding_plan_id=fp.id AND zfa.status='ACTIVE') zones
                 FROM feeding_plans fp
                 WHERE fp.organization_id=? AND EXISTS (
                   SELECT 1 FROM feeding_assignments fa WHERE fa.feeding_plan_id=fp.id AND fa.ranch_id=?
                 ) ORDER BY fp.id DESC`,
          [organizationId, ranchId],
        ),
        rows(
          `SELECT fri.id,DATE_FORMAT(fr.record_date,'%Y-%m-%d') recordDate,fp.name plan,z.name zone,
                 i.name item,fri.delivered_quantity quantity,i.unit,
                 ROUND(fri.delivered_quantity*fri.unit_cost,2) cost
                 FROM feeding_record_items fri JOIN feeding_records fr ON fr.id=fri.feeding_record_id
                 JOIN feeding_assignments fa ON fa.id=fr.feeding_assignment_id
                 JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
                 LEFT JOIN zones z ON z.id=fa.zone_id
                 JOIN inventory_items i ON i.id=fri.inventory_item_id
                 WHERE fa.ranch_id=? ORDER BY fr.record_date DESC,fri.id DESC LIMIT 100`,
          [ranchId],
        ),
      ]),
    );
    const [
      [
        weights,
        movements,
        vaccinations,
        finances,
        collaborators,
        subscription,
        vaccines,
        vaccineCatalog,
        financialCategories,
        fieldReports,
      ],
      [animals, zones, treatments, inventory, notifications, feedingPlans, feedingRecords],
    ] = await Promise.all([independentReads, dependentReads]);
    return {
      context: current,
      ranches,
      breeds,
      animals,
      zones,
      weights,
      movements,
      treatments,
      vaccinations,
      inventory,
      finances,
      notifications,
      collaborators,
      vaccines,
      vaccineCatalog,
      financialCategories,
      fieldReports,
      feedingPlans,
      feedingRecords,
      pendingInvitations,
      subscription: subscription[0] ?? null,
    };
  },

  markNotificationsRead(userId: number) {
    return databasePool.execute(
      'UPDATE notifications SET is_read=1,read_at=NOW() WHERE user_id=? AND is_read=0',
      [userId],
    );
  },

  async changePlan(
    userId: number,
    planCode: string,
    billingPeriod: 'MONTHLY' | 'ANNUAL',
    ranchId: number,
  ) {
    // Con cobros reales activos, el cambio de plan solo puede pasar por Stripe.
    if (env.NODE_ENV === 'production' || env.STRIPE_SECRET_KEY)
      throw new OwnerDataError(
        'Los cambios de plan se pagan con tarjeta. Hazlo desde la versión web de GanadoIA.',
      );
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [organizations] = await connection.query<RowDataPacket[]>(
        "SELECT id FROM organizations WHERE owner_user_id=? AND status='ACTIVE' LIMIT 1",
        [userId],
      );
      const organizationId = Number(organizations[0]?.id);
      if (!organizationId)
        throw new OwnerDataError('Solo el propietario puede cambiar el plan.', 403);
      const [ranches] = await connection.query<RowDataPacket[]>(
        "SELECT country FROM ranches WHERE id=? AND organization_id=? AND status='ACTIVE' AND deleted_at IS NULL LIMIT 1",
        [ranchId, organizationId],
      );
      if (!ranches[0]) throw new OwnerDataError('El rancho seleccionado no es válido.');
      const [plans] = await connection.query<RowDataPacket[]>(
        "SELECT id,monthly_price monthlyPrice,annual_price annualPrice,currency FROM plans WHERE code=? AND status='ACTIVE' LIMIT 1",
        [planCode],
      );
      const plan = plans[0];
      if (!plan) throw new OwnerDataError('El plan seleccionado no está disponible.');
      await connection.execute(
        "UPDATE subscriptions SET status='CANCELLED',cancelled_at=NOW() WHERE organization_id=? AND status IN ('TRIAL','ACTIVE','PAYMENT_PENDING')",
        [organizationId],
      );
      const quote = await exchangeRates.quote(String(ranches[0].country));
      const usdAmount = Number(billingPeriod === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice);
      const amount = Number((usdAmount * quote.rate).toFixed(2));
      const interval = billingPeriod === 'ANNUAL' ? 'YEAR' : 'MONTH';
      const [subscription] = await connection.execute<ResultSetHeader>(
        `INSERT INTO subscriptions (organization_id,plan_id,billing_period,start_date,end_date,next_billing_date,agreed_price,currency,auto_renew,status)
         VALUES (?,?,?,NOW(),DATE_ADD(NOW(),INTERVAL 1 ${interval}),DATE_ADD(NOW(),INTERVAL 1 ${interval}),?,?,1,'ACTIVE')`,
        [organizationId, plan.id, billingPeriod, amount, quote.currency],
      );
      await connection.execute(
        `INSERT INTO payments (subscription_id,organization_id,provider,external_transaction_id,amount,currency,payment_date,status,is_simulation,registered_by)
         VALUES (?,?,'PAYPAL_SIMULATION',?,?,?,NOW(),'APPROVED',1,?)`,
        [
          subscription.insertId,
          organizationId,
          `SIM-${Date.now()}-${organizationId}`,
          amount,
          quote.currency,
          userId,
        ],
      );
      await connection.commit();
      return { message: 'Plan cambiado correctamente mediante pago simulado.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async createAnimals(
    userId: number,
    animals: Array<{
      earTag: string;
      sex: 'MALE' | 'FEMALE';
      breed: string;
      birthDate?: string;
      initialWeight?: number;
      zoneId?: number;
      estimatedValue?: number;
    }>,
    selectedRanchId: number,
  ) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [context] = await connection.query<RowDataPacket[]>(
        `SELECT o.id organizationId,r.id ranchId FROM organizations o
         JOIN ranches r ON r.organization_id=o.id AND r.status='ACTIVE'
         WHERE o.status='ACTIVE' AND (o.owner_user_id=? OR EXISTS (
           SELECT 1 FROM organization_users ou
           JOIN user_roles ur ON ur.organization_user_id=ou.id
           JOIN roles ro ON ro.id=ur.role_id AND ro.name IN ('Co-Propietario','Colaborador')
           JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=r.id
           WHERE ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
         )) AND r.id=? ORDER BY r.id LIMIT 1`,
        [userId, userId, selectedRanchId],
      );
      if (!context[0]) throw new OwnerDataError('El usuario no tiene un rancho activo.', 403);
      // Límite de animales del plan: se bloquea la organización para que dos cargas a la vez
      // no puedan pasarse del límite.
      const organizationId = Number(context[0].organizationId);
      const ranchId = Number(context[0].ranchId);
      await connection.query('SELECT id FROM organizations WHERE id=? FOR UPDATE', [
        organizationId,
      ]);
      assertWithinLimit(
        await planLimits(organizationId, connection),
        'ANIMALS',
        await activeAnimals(organizationId, connection),
        animals.length,
      );
      const [ranches] = await connection.query<RowDataPacket[]>(
        "SELECT name FROM ranches WHERE id=? AND organization_id=? AND status='ACTIVE' AND deleted_at IS NULL FOR UPDATE",
        [ranchId, organizationId],
      );
      if (!ranches[0]) throw new OwnerDataError('El rancho ya no está activo.', 403);
      const codes = await allocateAnimalCodes(
        connection,
        organizationId,
        ranchId,
        String(ranches[0].name),
        animals.length,
      );
      for (const [index, animal] of animals.entries()) {
        const [duplicate] = await connection.query<RowDataPacket[]>(
          'SELECT id FROM animals WHERE organization_id=? AND ear_tag=? AND deleted_at IS NULL LIMIT 1 FOR UPDATE',
          [organizationId, animal.earTag],
        );
        if (duplicate[0]) throw new OwnerDataError('La caravana ya está registrada.');
        await connection.execute('INSERT IGNORE INTO breeds (name,is_active) VALUES (?,1)', [
          animal.breed,
        ]);
        const [breed] = await connection.query<RowDataPacket[]>(
          'SELECT id FROM breeds WHERE name=? LIMIT 1',
          [animal.breed],
        );
        if (!breed[0]) throw new OwnerDataError(`No se pudo registrar la raza ${animal.breed}.`);
        if (animal.zoneId) {
          await assertZoneAvailable(
            Number(context[0].ranchId),
            animal.zoneId,
            undefined,
            connection,
          );
        }
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO animals (organization_id,ranch_id,current_zone_id,breed_id,code,ear_tag,sex,birth_date,estimated_value,created_by,health_status,animal_status)
           VALUES (?,?,?,?,?,?,?,?,?,?, 'HEALTHY','ACTIVE')`,
          [
            organizationId,
            ranchId,
            animal.zoneId ?? null,
            breed[0].id,
            codes[index],
            animal.earTag,
            animal.sex,
            animal.birthDate ?? null,
            animal.estimatedValue ?? null,
            userId,
          ],
        );
        if (animal.initialWeight)
          await connection.execute(
            "INSERT INTO animal_weights (animal_id,weight_kg,weighing_date,method,registered_by) VALUES (?,?,NOW(),'Registro inicial',?)",
            [result.insertId, animal.initialWeight, userId],
          );
      }
      await connection.commit();
      return { created: codes.length };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async createZone(
    userId: number,
    input: {
      name: string;
      zoneType: 'WATER' | 'FEEDING' | 'CORRAL' | 'GRAZING' | 'VETERINARY' | 'ISOLATION' | 'OTHER';
      capacity?: number;
      description?: string;
      ranchId: number;
    },
  ) {
    // La zona se registra en el rancho activo del usuario, no en su primer rancho.
    const [context] = await databasePool.query<RowDataPacket[]>(
      `SELECT r.id ranchId FROM organizations o JOIN ranches r ON r.organization_id=o.id AND r.status='ACTIVE'
       WHERE o.status='ACTIVE' AND (o.owner_user_id=? OR EXISTS (
         SELECT 1 FROM organization_users ou
         JOIN user_roles ur ON ur.organization_user_id=ou.id
         JOIN roles ro ON ro.id=ur.role_id AND ro.name='Co-Propietario'
         JOIN user_ranches ux ON ux.organization_user_id=ou.id AND ux.ranch_id=r.id
         WHERE ou.organization_id=o.id AND ou.user_id=? AND ou.status='ACTIVE'
       )) AND r.id=? LIMIT 1 FOR UPDATE`,
      [userId, userId, input.ranchId],
    );
    if (!context[0])
      throw new OwnerDataError('No tienes permiso para registrar zonas en este rancho.', 403);
    const [duplicate] = await databasePool.query<RowDataPacket[]>(
      "SELECT id FROM zones WHERE ranch_id=? AND LOWER(name)=LOWER(?) AND status='ACTIVE' LIMIT 1",
      [context[0].ranchId, input.name],
    );
    if (duplicate[0])
      throw new OwnerDataError(`Ya existe una zona o corral llamado ${input.name}.`);
    const [result] = await databasePool.execute<ResultSetHeader>(
      "INSERT INTO zones (ranch_id,name,zone_type,capacity,description,created_by,status) VALUES (?,?,?,?,?,?,'ACTIVE')",
      [
        context[0].ranchId,
        input.name,
        input.zoneType,
        input.capacity ?? null,
        input.description ?? null,
        userId,
      ],
    );
    return { id: result.insertId, message: 'Zona registrada correctamente.' };
  },
};
