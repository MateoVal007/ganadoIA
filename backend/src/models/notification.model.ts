import { databasePool } from '../config/database.js';

export const notificationModel = {
  async createDailySubscriptionReminders() {
    await databasePool.execute(
      `INSERT INTO notifications (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
       SELECT recipients.userId,s.organization_id,'Tu plan vence pronto',
       CONCAT('Faltan ',GREATEST(DATEDIFF(s.end_date,CURRENT_DATE),0),' día(s) para que venza tu plan ',p.name,'.'),
       'SUBSCRIPTION_EXPIRY','SUBSCRIPTION',s.id
       FROM subscriptions s JOIN plans p ON p.id=s.plan_id
       JOIN (
         SELECT o.id organizationId,o.owner_user_id userId FROM organizations o WHERE o.status='ACTIVE'
         UNION
         SELECT ou.organization_id,ou.user_id FROM organization_users ou
         JOIN user_roles ur ON ur.organization_user_id=ou.id JOIN roles ro ON ro.id=ur.role_id AND ro.name='Co-Propietario'
         WHERE ou.status='ACTIVE'
       ) recipients ON recipients.organizationId=s.organization_id
       WHERE s.status IN ('TRIAL','ACTIVE') AND DATEDIFF(s.end_date,CURRENT_DATE) BETWEEN 0 AND 7
       AND NOT EXISTS (
         SELECT 1 FROM notifications n WHERE n.user_id=recipients.userId
         AND n.reference_type='SUBSCRIPTION' AND n.reference_id=s.id
         AND n.notification_type='SUBSCRIPTION_EXPIRY' AND DATE(n.created_at)=CURRENT_DATE
       )`,
    );
  },
};

export async function notifyManagers(
  organizationId: number,
  actorId: number,
  title: string,
  body: string,
  referenceType: string,
  referenceId: number,
) {
  try {
    await databasePool.execute(
      `INSERT INTO notifications (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
     SELECT recipients.userId,?,?,?,?,?,? FROM (
       SELECT o.owner_user_id userId FROM organizations o WHERE o.id=?
       UNION
       SELECT ou.user_id FROM organization_users ou JOIN user_roles ur ON ur.organization_user_id=ou.id
       JOIN roles ro ON ro.id=ur.role_id AND ro.name='Co-Propietario'
       WHERE ou.organization_id=? AND ou.status='ACTIVE'
     ) recipients WHERE recipients.userId<>?`,
      [
        organizationId,
        title,
        body,
        'RANCH_ACTIVITY',
        referenceType,
        referenceId,
        organizationId,
        organizationId,
        actorId,
      ],
    );
  } catch (error) {
    console.error('No se pudo crear la notificación del registro guardado:', error);
  }
}
