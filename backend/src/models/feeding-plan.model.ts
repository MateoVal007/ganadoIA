import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { databasePool } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { feedingConsumptionModel } from './feeding-consumption.model.js';
import { access } from './ranch-access.model.js';

type FeedingPlanInput = {
  ranchId: number;
  name: string;
  objective: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  status?: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  // Consumo diario de cada corral asignado.
  items?: Array<{ inventoryItemId: number; dailyQuantity: number }>;
  zoneIds?: number[];
};

async function validFeedingItems(
  connection: PoolConnection,
  organizationId: number,
  input: FeedingPlanInput,
) {
  const items = input.items ?? [];
  if (!items.length) return [];
  const ids = items.map((item) => item.inventoryItemId);
  if (new Set(ids).size !== ids.length)
    throw new AppError(400, 'Cada producto del inventario solo puede aparecer una vez en el plan.');
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT id,name,unit,unit_cost unitCost FROM inventory_items
     WHERE organization_id=? AND is_active=1 AND category IN ('FOOD','SUPPLY','OTHER') AND id IN (?)
       AND EXISTS (SELECT 1 FROM inventory_batches b JOIN warehouses w ON w.id=b.warehouse_id
       WHERE b.inventory_item_id=inventory_items.id AND w.ranch_id=? AND w.is_active=1)`,
    [organizationId, ids, input.ranchId],
  );
  if (rows.length !== ids.length)
    throw new AppError(400, 'Alguno de los productos no es un alimento válido del inventario.');
  // Corrales con animales: la cantidad por corral no puede superar lo que comen sus bovinos.
  const [zones] = input.zoneIds?.length
    ? await connection.query<RowDataPacket[]>(
        `SELECT z.name,COUNT(a.id) heads FROM zones z
         LEFT JOIN animals a ON a.current_zone_id=z.id AND a.animal_status='ACTIVE' AND a.deleted_at IS NULL
         WHERE z.id IN (?) GROUP BY z.id HAVING heads>0`,
        [input.zoneIds],
      )
    : [[] as RowDataPacket[]];
  const valid = items.map((item) => {
    const row = rows.find((candidate) => Number(candidate.id) === item.inventoryItemId)!;
    const unit = String(row.unit);
    const range = cattleRationRange(unit);
    if (item.dailyQuantity < range.min)
      throw new AppError(
        400,
        `El consumo de ${String(row.name)} debe ser de al menos ${range.min} ${unit} por corral al día.`,
      );
    for (const zone of zones) {
      const maximum = clean(range.max * Number(zone.heads));
      if (item.dailyQuantity > maximum)
        throw new AppError(
          400,
          `${String(zone.name)} tiene ${Number(zone.heads)} animal(es): el consumo de ${String(row.name)} no puede superar ${maximum} ${unit} al día.`,
        );
    }
    return {
      ...item,
      unit,
      unitCost: Number(row.unitCost ?? 0),
      kg: range.toKg ? item.dailyQuantity * range.toKg : 0,
    };
  });
  const totalKg = valid.reduce((sum, item) => sum + item.kg, 0);
  for (const zone of zones)
    if (totalKg > MAX_RATION_KG * Number(zone.heads))
      throw new AppError(
        400,
        `El plan suma ${Math.round(totalKg * 100) / 100} kg al día y ${String(zone.name)} tiene ${Number(zone.heads)} animal(es); un bovino no consume más de ${MAX_RATION_KG} kg diarios.`,
      );
  return valid;
}

// Límites diarios por bovino: desde un suplemento mineral (~20 g) hasta forraje verde o ensilaje (~80 kg).
const MIN_RATION_KG = 0.02;
const MAX_RATION_KG = 80;
const massToKg: Record<string, number> = { mg: 0.000001, g: 0.001, kg: 1, t: 1000 };
const volumeToL: Record<string, number> = { mL: 0.001, L: 1, gal: 3.785 };
const clean = (value: number) => Number(value.toPrecision(6));
function cattleRationRange(unit: string) {
  if (massToKg[unit])
    return {
      min: clean(MIN_RATION_KG / massToKg[unit]),
      max: clean(MAX_RATION_KG / massToKg[unit]),
      toKg: massToKg[unit],
    };
  // Líquidos (melaza, suero, agua medicada): hasta 150 L por animal al día.
  if (volumeToL[unit])
    return { min: clean(0.02 / volumeToL[unit]), max: clean(150 / volumeToL[unit]), toKg: 0 };
  return { min: 0.01, max: 10, toKg: 0 };
}

async function validFeedingZones(
  connection: PoolConnection,
  input: FeedingPlanInput,
  planId?: number,
) {
  const zoneIds = [...new Set(input.zoneIds ?? [])];
  if (!zoneIds.length) return [];
  const [zones] = await connection.query<RowDataPacket[]>(
    "SELECT id FROM zones WHERE ranch_id=? AND status='ACTIVE' AND id IN (?) ORDER BY id FOR UPDATE",
    [input.ranchId, zoneIds],
  );
  if (zones.length !== zoneIds.length)
    throw new AppError(400, 'Alguna de las zonas no pertenece al rancho activo.');
  const [busy] = await connection.query<RowDataPacket[]>(
    `SELECT z.name zoneName,fp.name planName FROM feeding_assignments fa
     JOIN feeding_plans fp ON fp.id=fa.feeding_plan_id JOIN zones z ON z.id=fa.zone_id
     WHERE fa.zone_id IN (?) AND fa.status='ACTIVE' AND fp.status IN ('DRAFT','ACTIVE','PAUSED')
     AND fp.id<>? LIMIT 1`,
    [zoneIds, planId ?? 0],
  );
  if (busy[0])
    throw new AppError(
      409,
      `${String(busy[0].zoneName)} ya tiene asignado el plan ${String(busy[0].planName)}. Finalízalo o quita la zona de ese plan primero.`,
    );
  return zoneIds;
}

async function saveFeedingItems(
  connection: PoolConnection,
  planId: number,
  items: Awaited<ReturnType<typeof validFeedingItems>>,
) {
  for (const item of items)
    await connection.execute(
      `INSERT INTO feeding_plan_items (feeding_plan_id,inventory_item_id,daily_quantity_per_animal,unit,estimated_unit_cost)
       VALUES (?,?,?,?,?)`,
      [planId, item.inventoryItemId, item.dailyQuantity, item.unit, item.unitCost],
    );
}

async function assignFeedingZones(
  connection: PoolConnection,
  planId: number,
  input: FeedingPlanInput,
  zoneIds: number[],
) {
  // El consumo empieza como pronto hoy: registrar un plan con fecha pasada no descuenta días retroactivos.
  for (const zoneId of zoneIds)
    await connection.execute(
      `INSERT INTO feeding_assignments (feeding_plan_id,zone_id,ranch_id,start_date,end_date,status)
       VALUES (?,?,?,GREATEST(COALESCE(?,CURDATE()),CURDATE()),?,'ACTIVE')`,
      [planId, zoneId, input.ranchId, input.startDate ?? null, input.endDate ?? null],
    );
}
export const feedingPlanModel = {
  async createFeedingPlan(userId: number, input: FeedingPlanInput) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    await feedingConsumptionModel.processDue(input.ranchId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const zoneIds = await validFeedingZones(connection, input);
      const items = await validFeedingItems(connection, Number(context.organizationId), input);
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO feeding_plans (organization_id,name,description,objective,start_date,end_date,status,created_by)
         VALUES (?,?,?,?,?,?,?,?)`,
        [
          context.organizationId,
          input.name,
          input.description ?? null,
          input.objective,
          input.startDate ?? null,
          input.endDate ?? null,
          input.status ?? 'ACTIVE',
          userId,
        ],
      );
      await saveFeedingItems(connection, result.insertId, items);
      if (zoneIds.length) await assignFeedingZones(connection, result.insertId, input, zoneIds);
      else
        // Sin zonas el plan queda vinculado solo al rancho (compatibilidad con la app móvil).
        await connection.execute(
          `INSERT INTO feeding_assignments (feeding_plan_id,ranch_id,start_date,end_date,status) VALUES (?,?,COALESCE(?,CURRENT_DATE),?,'ACTIVE')`,
          [result.insertId, input.ranchId, input.startDate ?? null, input.endDate ?? null],
        );
      await connection.commit();
      await feedingConsumptionModel.processDue(input.ranchId);
      return { id: result.insertId, message: 'Plan de alimentación registrado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async updateFeedingPlan(userId: number, planId: number, input: FeedingPlanInput) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    // Se cierra primero el consumo pendiente para que los días anteriores usen la ración vigente.
    await feedingConsumptionModel.processDue(input.ranchId);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [plans] = await connection.query<RowDataPacket[]>(
        `SELECT fp.id,fp.status FROM feeding_plans fp
         WHERE fp.id=? AND fp.organization_id=? AND fp.created_by=?
         AND EXISTS (SELECT 1 FROM feeding_assignments fa WHERE fa.feeding_plan_id=fp.id AND fa.ranch_id=?)
         FOR UPDATE`,
        [planId, context.organizationId, userId, input.ranchId],
      );
      const plan = plans[0];
      if (!plan) throw new AppError(403, 'Solo puedes editar planes creados por tu cuenta.');
      const zoneIds = await validFeedingZones(connection, input, planId);
      const items = await validFeedingItems(connection, Number(context.organizationId), input);
      const status = input.status ?? String(plan.status);
      await connection.execute(
        'UPDATE feeding_plans SET name=?,description=?,objective=?,start_date=?,end_date=?,status=? WHERE id=?',
        [
          input.name,
          input.description ?? null,
          input.objective,
          input.startDate ?? null,
          input.endDate ?? null,
          status,
          planId,
        ],
      );
      await connection.execute('DELETE FROM feeding_plan_items WHERE feeding_plan_id=?', [planId]);
      await saveFeedingItems(connection, planId, items);
      const [current] = await connection.query<RowDataPacket[]>(
        `SELECT zone_id zoneId FROM feeding_assignments
         WHERE feeding_plan_id=? AND ranch_id=? AND zone_id IS NOT NULL AND status='ACTIVE'`,
        [planId, input.ranchId],
      );
      const currentZones = current.map((row) => Number(row.zoneId));
      const removed = currentZones.filter((zoneId) => !zoneIds.includes(zoneId));
      if (removed.length)
        await connection.query(
          `UPDATE feeding_assignments SET status='COMPLETED',end_date=CURDATE()
           WHERE feeding_plan_id=? AND status='ACTIVE' AND zone_id IN (?)`,
          [planId, removed],
        );
      await assignFeedingZones(
        connection,
        planId,
        input,
        zoneIds.filter((zoneId) => !currentZones.includes(zoneId)),
      );
      // Las zonas que siguen asignadas toman las nuevas fechas; el inicio solo cambia si aún no hubo consumo.
      await connection.execute(
        `UPDATE feeding_assignments fa SET fa.end_date=?,
         fa.start_date=IF(EXISTS (SELECT 1 FROM feeding_records fr WHERE fr.feeding_assignment_id=fa.id),
           fa.start_date,GREATEST(COALESCE(?,CURDATE()),CURDATE()))
         WHERE fa.feeding_plan_id=? AND fa.status='ACTIVE' AND fa.zone_id IS NOT NULL`,
        [input.endDate ?? null, input.startDate ?? null, planId],
      );
      // Al reanudar un plan pausado no se cobran los días en pausa.
      if (plan.status === 'PAUSED' && status === 'ACTIVE')
        await connection.execute(
          `UPDATE feeding_assignments SET start_date=GREATEST(start_date,CURDATE())
           WHERE feeding_plan_id=? AND status='ACTIVE'`,
          [planId],
        );
      if (status === 'COMPLETED' || status === 'CANCELLED')
        await connection.execute(
          `UPDATE feeding_assignments SET status=?,end_date=COALESCE(end_date,CURDATE())
           WHERE feeding_plan_id=? AND status='ACTIVE'`,
          [status, planId],
        );
      await connection.commit();
      await feedingConsumptionModel.processDue(input.ranchId);
      return { message: 'Plan de alimentación actualizado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};
