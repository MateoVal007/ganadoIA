import type { OwnerData } from '../models/owner.model';
import { num, text } from './format';

// Mismas reglas de los planes de alimentación que el panel web (OwnerDashboardPage).
export const feedingObjectives = [
  ['MAINTENANCE', 'Mantenimiento'],
  ['GROWTH', 'Crecimiento'],
  ['FATTENING', 'Engorde'],
  ['REPRODUCTION', 'Reproducción'],
  ['MILK', 'Leche'],
  ['RECOVERY', 'Recuperación'],
  ['OTHER', 'Otro'],
] as const;

export const feedingStatuses = [
  ['ACTIVE', 'Activo'],
  ['PAUSED', 'Pausado'],
  ['COMPLETED', 'Finalizado'],
  ['CANCELLED', 'Cancelado'],
] as const;

export const objectiveLabel = (value: unknown) =>
  feedingObjectives.find(([key]) => key === value)?.[1] ?? text(value);

type FeedingItem = {
  inventoryItemId: number;
  name: string;
  unit: string;
  dailyQuantity: number;
  unitCost: number;
};
type FeedingZone = { zoneId: number; name: string; headcount: number };

// mysql2 entrega las columnas JSON ya parseadas, pero se acepta texto por seguridad.
const jsonList = <T>(value: unknown): T[] => {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string' && value)
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  return [];
};

export const planItems = (plan?: Record<string, unknown>) =>
  jsonList<FeedingItem>(plan?.items).map((item) => ({
    ...item,
    inventoryItemId: num(item.inventoryItemId),
    dailyQuantity: num(item.dailyQuantity),
    unitCost: num(item.unitCost),
  }));

export const planZones = (plan?: Record<string, unknown>) =>
  jsonList<FeedingZone>(plan?.zones).map((zone) => ({
    ...zone,
    zoneId: num(zone.zoneId),
    headcount: num(zone.headcount),
  }));

export const planHeadcount = (plan: Record<string, unknown>) =>
  planZones(plan).reduce((sum, zone) => sum + zone.headcount, 0);

// La cantidad del plan es por corral; los corrales vacíos no consumen.
export const feedingZoneCount = (plan: Record<string, unknown>) =>
  planZones(plan).filter((zone) => zone.headcount > 0).length;

/** Separa los miles con puntos (1234567 -> 1.234.567) sin expresiones regulares costosas. */
const withThousands = (digits: string) => {
  const parts: string[] = [];
  for (let end = digits.length; end > 0; end -= 3)
    parts.unshift(digits.slice(Math.max(0, end - 3), end));
  return parts.join('.');
};

export const quantity = (value: number, unit = '') => {
  const rounded = Math.round(value * 100) / 100;
  const [whole = '0', fraction] = String(Math.abs(rounded)).split('.');
  const formatted = `${rounded < 0 ? '-' : ''}${withThousands(whole)}${
    fraction ? `,${fraction}` : ''
  }`;
  return `${formatted} ${unit}`.trim();
};

/** Consumo diario total por producto de los planes activos del rancho. */
export function dailyConsumptionByItem(data: OwnerData) {
  const totals = new Map<number, number>();
  for (const plan of data.feedingPlans) {
    if (plan.status !== 'ACTIVE') continue;
    const corrals = feedingZoneCount(plan);
    for (const item of planItems(plan))
      totals.set(
        item.inventoryItemId,
        (totals.get(item.inventoryItemId) ?? 0) + item.dailyQuantity * corrals,
      );
  }
  return totals;
}

// Mismos límites que valida el backend: ración diaria realista para un bovino.
export const massToKg: Record<string, number> = { mg: 0.000001, g: 0.001, kg: 1, t: 1000 };
const volumeToL: Record<string, number> = { mL: 0.001, L: 1, gal: 3.785 };
const cleanLimit = (value: number) => Number(value.toPrecision(6));
export function cattleRationRange(unit: string) {
  const mass = massToKg[unit];
  if (mass) return { min: cleanLimit(0.02 / mass), max: cleanLimit(80 / mass) };
  const volume = volumeToL[unit];
  if (volume) return { min: cleanLimit(0.02 / volume), max: cleanLimit(150 / volume) };
  return { min: 0.01, max: 10 };
}

export const feedableInventory = (data: OwnerData) =>
  data.inventory.filter((item) => !['MEDICATION', 'VACCINE', 'TOOL'].includes(text(item.category)));
