import type { RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { ORGANIZATION_LOCKED, PURGE_AFTER_DAYS } from '../models/billing.model.js';

/**
 * Borra todos los datos de una organización. Varias tablas restringen el borrado en cascada
 * (nacimientos, inventario, finanzas, pagos, reportes, invitaciones), así que primero se eliminan
 * esos registros y al final la organización, que arrastra el resto por ON DELETE CASCADE.
 */
async function deleteOrganizationData(connection: PoolConnection, organizationId: number) {
  const steps = [
    `DELETE b FROM births b JOIN animals a ON a.id=b.mother_id WHERE a.organization_id=?`,
    'DELETE FROM feeding_plans WHERE organization_id=?',
    `DELETE fri FROM feeding_record_items fri JOIN inventory_items ii ON ii.id=fri.inventory_item_id
     WHERE ii.organization_id=?`,
    `DELETE fpi FROM feeding_plan_items fpi JOIN inventory_items ii ON ii.id=fpi.inventory_item_id
     WHERE ii.organization_id=?`,
    `DELETE im FROM inventory_movements im JOIN inventory_items ii ON ii.id=im.inventory_item_id
     WHERE ii.organization_id=?`,
    `DELETE ib FROM inventory_batches ib JOIN inventory_items ii ON ii.id=ib.inventory_item_id
     WHERE ii.organization_id=?`,
    'DELETE FROM inventory_items WHERE organization_id=?',
    'DELETE FROM animals WHERE organization_id=?',
    'DELETE FROM financial_transactions WHERE organization_id=?',
    'DELETE FROM payments WHERE organization_id=?',
    'DELETE FROM field_reports WHERE organization_id=?',
    'DELETE FROM invitations WHERE organization_id=?',
    'DELETE FROM organizations WHERE id=?',
  ];
  for (const sql of steps) await connection.query(sql, [organizationId]);
}

/**
 * Elimina la cuenta del propietario si ya no es dueño de otra organización. Si dejó registros en
 * ranchos de otros (por ejemplo, como colaborador), la cuenta se anonimiza en lugar de borrarse.
 */
async function deleteOwnerAccount(connection: PoolConnection, userId: number) {
  const [owned] = await connection.query<RowDataPacket[]>(
    'SELECT 1 FROM organizations WHERE owner_user_id=? LIMIT 1',
    [userId],
  );
  if (owned[0]) return;
  await connection.query('SAVEPOINT owner_account');
  try {
    await connection.query('DELETE FROM users WHERE id=?', [userId]);
  } catch {
    await connection.query('ROLLBACK TO SAVEPOINT owner_account');
    await connection.query(
      `UPDATE users SET status='INACTIVE',deleted_at=NOW(),profile_image_data=NULL,phone=NULL,
       email=CONCAT('eliminado-',id,'@ganadoia.invalid') WHERE id=?`,
      [userId],
    );
  }
}

export const subscriptionPurgeModel = {
  async stripeIds(organizationId: number) {
    const [rows] = await databasePool.query<RowDataPacket[]>(
      `SELECT stripe_subscription_id id FROM subscriptions
     WHERE organization_id=? AND stripe_subscription_id IS NOT NULL`,
      [organizationId],
    );
    return rows;
  },
  /** Inicia (o reinicia, si pagó) el plazo de 30 días de cada organización. */
  async trackLapses() {
    await databasePool.query(
      `UPDATE organizations o SET o.payment_lapsed_at=NOW()
       WHERE o.payment_lapsed_at IS NULL AND o.deleted_at IS NULL AND ${ORGANIZATION_LOCKED}`,
    );
    await databasePool.query(
      `UPDATE organizations o SET o.payment_lapsed_at=NULL
       WHERE o.payment_lapsed_at IS NOT NULL AND NOT ${ORGANIZATION_LOCKED}`,
    );
  },

  async expiredOrganizations() {
    const [organizations] = await databasePool.query<RowDataPacket[]>(
      `SELECT o.id,o.owner_user_id ownerUserId,o.name FROM organizations o
       WHERE o.payment_lapsed_at <= DATE_SUB(NOW(),INTERVAL ? DAY) AND ${ORGANIZATION_LOCKED}`,
      [PURGE_AFTER_DAYS],
    );
    return organizations;
  },
  async remove(organizationId: number, ownerUserId: number) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await deleteOrganizationData(connection, organizationId);
      await deleteOwnerAccount(connection, ownerUserId);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  /** Ensayo sin efectos: ejecuta el borrado dentro de una transacción y lo revierte. */
  async dryRun(organizationId: number, ownerUserId: number) {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await deleteOrganizationData(connection, organizationId);
      await deleteOwnerAccount(connection, ownerUserId);
    } finally {
      await connection.rollback();
      connection.release();
    }
  },
};
