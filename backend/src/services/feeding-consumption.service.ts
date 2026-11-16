import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { databasePool } from '../config/database.js';

// Límite de días que se regularizan de una sola vez para una asignación antigua.
const MAX_CATCH_UP_DAYS = 366;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

const addDays = (isoDate: string, days: number) => {
  const next = new Date(`${isoDate}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

const daysBetween = (from: string, to: string) =>
  Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86_400_000,
  ) + 1;

type Shortage = { item: string; missing: number; unit: string };

async function consumeFromBatches(
  connection: PoolConnection,
  input: {
    ranchId: number;
    inventoryItemId: number;
    required: number;
    fallbackUnitCost: number;
    recordId: number;
    day: string;
    registeredBy: number;
    reason: string;
  },
) {
  const [batches] = await connection.query<RowDataPacket[]>(
    `SELECT b.id,b.warehouse_id warehouseId,b.quantity,b.unit_cost unitCost
     FROM inventory_batches b JOIN warehouses w ON w.id=b.warehouse_id
     WHERE b.inventory_item_id=? AND w.ranch_id=? AND b.quantity>0
     ORDER BY b.expiration_date IS NULL,b.expiration_date,b.received_at,b.id FOR UPDATE`,
    [input.inventoryItemId, input.ranchId],
  );
  let pending = input.required,
    delivered = 0,
    cost = 0,
    firstMovementId: number | null = null;
  for (const batch of batches) {
    if (pending <= 0) break;
    const taken = round3(Math.min(pending, Number(batch.quantity)));
    if (taken <= 0) continue;
    const unitCost = Number(batch.unitCost) || input.fallbackUnitCost;
    await connection.execute('UPDATE inventory_batches SET quantity=quantity-? WHERE id=?', [
      taken,
      batch.id,
    ]);
    const [movement] = await connection.execute<ResultSetHeader>(
      `INSERT INTO inventory_movements (warehouse_id,inventory_item_id,batch_id,movement_type,quantity,unit_cost,movement_date,reference_type,reference_id,reason,registered_by,sync_status)
       VALUES (?,?,?,'CONSUMPTION',?,?,?,'FEEDING_RECORD',?,?,?,'SYNCED')`,
      [
        batch.warehouseId,
        input.inventoryItemId,
        batch.id,
        taken,
        unitCost,
        `${input.day} 00:00:00`,
        input.recordId,
        input.reason,
        input.registeredBy,
      ],
    );
    firstMovementId ??= movement.insertId;
    pending = round3(pending - taken);
    delivered = round3(delivered + taken);
    cost += taken * unitCost;
  }
  return { delivered, cost, movementId: firstMovementId };
}

/**
 * Registra el consumo diario de cada asignación activa de un rancho y descuenta
 * el inventario. Cada día pendiente genera un feeding_record, de modo que el
 * proceso es idempotente: volver a ejecutarlo el mismo día no descuenta dos veces.
 */
async function processAssignment(assignmentId: number) {
  const connection = await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    // El bloqueo de la asignación serializa procesos concurrentes (varios backends sobre la misma base).
    const [assignments] = await connection.query<RowDataPacket[]>(
      `SELECT fa.id,fa.ranch_id ranchId,fa.zone_id zoneId,fp.id planId,fp.name planName,
        fp.organization_id organizationId,fp.created_by createdBy,z.name zoneName,
        DATE_FORMAT(fa.start_date,'%Y-%m-%d') startDate,
        DATE_FORMAT(LEAST(CURDATE(),COALESCE(fa.end_date,CURDATE())),'%Y-%m-%d') lastDue
       FROM feeding_assignments fa JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
       JOIN zones z ON z.id=fa.zone_id
       WHERE fa.id=? AND fa.status='ACTIVE' AND fp.status='ACTIVE' FOR UPDATE`,
      [assignmentId],
    );
    const assignment = assignments[0];
    // Lectura con bloqueo para ver los registros confirmados por otro proceso mientras esperábamos.
    const [latest] = assignment
      ? await connection.query<RowDataPacket[]>(
          `SELECT DATE_FORMAT(DATE_ADD(DATE(MAX(record_date)),INTERVAL 1 DAY),'%Y-%m-%d') nextDue
           FROM feeding_records WHERE feeding_assignment_id=? FOR SHARE`,
          [assignmentId],
        )
      : [[]];
    const nextDue = latest[0]?.nextDue ? String(latest[0].nextDue) : '';
    if (assignment)
      assignment.firstDue =
        nextDue > String(assignment.startDate) ? nextDue : String(assignment.startDate);
    if (!assignment || String(assignment.firstDue) > String(assignment.lastDue)) {
      await connection.commit();
      return [];
    }
    // daily_quantity_per_animal guarda el consumo diario de cada corral asignado (no por animal).
    const [items] = await connection.query<RowDataPacket[]>(
      `SELECT fpi.inventory_item_id inventoryItemId,fpi.daily_quantity_per_animal dailyQuantity,
        i.unit,i.unit_cost unitCost,i.name
       FROM feeding_plan_items fpi JOIN inventory_items i ON i.id=fpi.inventory_item_id
       WHERE fpi.feeding_plan_id=?`,
      [assignment.planId],
    );
    if (!items.length) {
      await connection.commit();
      return [];
    }
    const [heads] = await connection.query<RowDataPacket[]>(
      `SELECT COUNT(*) total FROM animals
       WHERE current_zone_id=? AND animal_status='ACTIVE' AND deleted_at IS NULL`,
      [assignment.zoneId],
    );
    const headcount = Number(heads[0]?.total ?? 0);
    const units = [...new Set(items.map((item) => String(item.unit)))];
    const recordUnit = units.length === 1 ? units[0]! : 'mixto';
    const totalDays = Math.min(
      daysBetween(String(assignment.firstDue), String(assignment.lastDue)),
      MAX_CATCH_UP_DAYS,
    );
    const firstDay = addDays(String(assignment.lastDue), 1 - totalDays);
    const shortages = new Map<number, Shortage>();

    for (let offset = 0; offset < totalDays; offset += 1) {
      const day = addDays(firstDay, offset);
      const programmed = round3(
        headcount ? items.reduce((sum, item) => sum + Number(item.dailyQuantity), 0) : 0,
      );
      const [record] = await connection.execute<ResultSetHeader>(
        `INSERT INTO feeding_records (feeding_assignment_id,record_date,programmed_quantity,delivered_quantity,consumed_quantity,unit,registered_by,observations,sync_status)
         VALUES (?,?,?,0,0,?,?,?,'SYNCED')`,
        [
          assignment.id,
          `${day} 00:00:00`,
          programmed,
          recordUnit,
          assignment.createdBy,
          headcount
            ? `Consumo automático del corral ${String(assignment.zoneName)} (${headcount} animal(es)).`
            : `Sin consumo: el corral ${String(assignment.zoneName)} no tenía animales.`,
        ],
      );
      let delivered = 0,
        totalCost = 0;
      for (const item of items) {
        // Un corral vacío no consume alimento ese día.
        const required = headcount ? round3(Number(item.dailyQuantity)) : 0;
        const consumed = required
          ? await consumeFromBatches(connection, {
              ranchId: Number(assignment.ranchId),
              inventoryItemId: Number(item.inventoryItemId),
              required,
              fallbackUnitCost: Number(item.unitCost) || 0,
              recordId: record.insertId,
              day,
              registeredBy: Number(assignment.createdBy),
              reason: `Plan de alimentación ${String(assignment.planName)} · ${String(assignment.zoneName)}`,
            })
          : { delivered: 0, cost: 0, movementId: null };
        await connection.execute(
          `INSERT INTO feeding_record_items (feeding_record_id,inventory_item_id,inventory_movement_id,delivered_quantity,consumed_quantity,unit_cost)
           VALUES (?,?,?,?,?,?)`,
          [
            record.insertId,
            item.inventoryItemId,
            consumed.movementId,
            consumed.delivered,
            consumed.delivered,
            consumed.delivered ? round3(consumed.cost / consumed.delivered) : 0,
          ],
        );
        delivered += consumed.delivered;
        totalCost += consumed.cost;
        const missing = round3(required - consumed.delivered);
        if (missing > 0) {
          const current = shortages.get(Number(item.inventoryItemId));
          shortages.set(Number(item.inventoryItemId), {
            item: String(item.name),
            unit: String(item.unit),
            missing: round3((current?.missing ?? 0) + missing),
          });
        }
      }
      await connection.execute(
        'UPDATE feeding_records SET delivered_quantity=?,consumed_quantity=?,total_cost=? WHERE id=?',
        [round3(delivered), round3(delivered), Math.round(totalCost * 100) / 100, record.insertId],
      );
    }
    await connection.commit();
    return shortages.size
      ? [
          {
            organizationId: Number(assignment.organizationId),
            planName: String(assignment.planName),
            zoneName: String(assignment.zoneName),
            planCreator: Number(assignment.createdBy),
            shortages: [...shortages.values()],
          },
        ]
      : [];
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function notifyShortage(alert: Awaited<ReturnType<typeof processAssignment>>[number]) {
  const detail = alert.shortages
    .map((shortage) => `${shortage.item} (faltaron ${shortage.missing} ${shortage.unit})`)
    .join(', ');
  await databasePool.execute(
    `INSERT INTO notifications (user_id,organization_id,title,body,notification_type,reference_type,reference_id)
     SELECT recipients.userId,?,'Stock insuficiente para alimentación',?,'RANCH_ACTIVITY','FEEDING_PLAN',NULL
     FROM (
       SELECT o.owner_user_id userId FROM organizations o WHERE o.id=?
       UNION SELECT ?
       UNION
       SELECT ou.user_id FROM organization_users ou JOIN user_roles ur ON ur.organization_user_id=ou.id
       JOIN roles ro ON ro.id=ur.role_id AND ro.name='Co-Propietario'
       WHERE ou.organization_id=? AND ou.status='ACTIVE'
     ) recipients`,
    [
      alert.organizationId,
      `El plan ${alert.planName} en ${alert.zoneName} no pudo cubrirse por completo: ${detail}. Repón el inventario.`,
      alert.organizationId,
      alert.planCreator,
      alert.organizationId,
    ],
  );
}

export const feedingConsumptionService = {
  /** Regulariza el consumo pendiente de un rancho (o de todos si no se indica). */
  async processDue(ranchId?: number) {
    const [assignments] = await databasePool.query<RowDataPacket[]>(
      `SELECT fa.id FROM feeding_assignments fa JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id
       WHERE fa.zone_id IS NOT NULL AND fa.status='ACTIVE' AND fp.status='ACTIVE'
       AND fa.start_date<=CURDATE() ${ranchId ? 'AND fa.ranch_id=?' : ''}
       AND EXISTS (SELECT 1 FROM feeding_plan_items fpi WHERE fpi.feeding_plan_id=fp.id)`,
      ranchId ? [ranchId] : [],
    );
    for (const { id } of assignments) {
      for (const alert of await processAssignment(Number(id))) await notifyShortage(alert);
    }
    // query (no execute): una sola ida y vuelta a la base en lugar de preparar y ejecutar.
    // Las asignaciones cuya fecha final ya pasó quedan completadas, y también el plan si no le queda ninguna activa.
    await databasePool.query(
      `UPDATE feeding_assignments SET status='COMPLETED'
       WHERE status='ACTIVE' AND end_date IS NOT NULL AND end_date<CURDATE() ${ranchId ? 'AND ranch_id=?' : ''}`,
      ranchId ? [ranchId] : [],
    );
    await databasePool.query(
      `UPDATE feeding_plans fp SET fp.status='COMPLETED'
       WHERE fp.status='ACTIVE' AND fp.end_date IS NOT NULL AND fp.end_date<CURDATE()
       AND NOT EXISTS (SELECT 1 FROM feeding_assignments fa WHERE fa.feeding_plan_id=fp.id AND fa.status='ACTIVE')`,
    );
  },
};
