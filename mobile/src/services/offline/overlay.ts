import type { OutboxItem } from './database';

/**
 * Muestra en la interfaz los cambios hechos sin conexión: parte de la última copia del servidor
 * (/owner/data) y le aplica, en orden, los cambios pendientes. La copia guardada no se modifica;
 * al sincronizar se descarta esta vista y se recupera todo del servidor.
 */
type Row = Record<string, unknown>;
type OwnerSnapshot = Record<string, unknown> & { context?: Row | null };

/** Identificador temporal (negativo) de lo creado sin conexión, único por cambio y posición. */
export const localId = (outboxId: number, index = 0) => -(outboxId * 1000 + index + 1);

const list = (snapshot: OwnerSnapshot, key: string) =>
  (Array.isArray(snapshot[key]) ? (snapshot[key] as Row[]) : []).slice();
const pathId = (path: string) => Number(/\/(-?\d+)(\/[\w-]+)?$/.exec(path)?.[1]);
const defined = (row: Row) =>
  Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined));

function mergeById(snapshot: OwnerSnapshot, key: string, id: number, patch: Row, idKey = 'id') {
  snapshot[key] = list(snapshot, key).map((row) =>
    Number(row[idKey]) === id ? { ...row, ...defined(patch), _pending: true } : row,
  );
}

function apply(snapshot: OwnerSnapshot, item: OutboxItem, userId: number) {
  const body = (item.body ?? {}) as Row;
  const ranchId = Number(snapshot.context?.ranchId);
  // Los cambios de otro rancho no se muestran en éste.
  if (body.ranchId !== undefined && Number(body.ranchId) !== ranchId) return;
  const zones = list(snapshot, 'zones');
  const animals = list(snapshot, 'animals');
  const zoneName = (id: unknown) => zones.find((zone) => Number(zone.id) === Number(id))?.name;
  const animalCode = (id: unknown) =>
    animals.find((animal) => Number(animal.id) === Number(id))?.code;
  const base = { createdBy: userId, _pending: true };
  const path = item.path;

  if (item.method === 'POST' && path === '/owner/movements') {
    const animal = animals.find((row) => Number(row.id) === Number(body.animalId));
    if (!animal) return;
    snapshot.movements = [
      {
        ...base,
        id: localId(item.id),
        animalId: animal.id,
        code: animal.code,
        earTag: animal.earTag,
        breed: animal.breed,
        originZoneId: body.originZoneId ?? null,
        destinationZoneId: body.destinationZoneId ?? null,
        origin: zoneName(body.originZoneId) ?? null,
        destination: zoneName(body.destinationZoneId) ?? null,
        movementDate: body.date,
        reason: body.reason,
        movementType: 'ZONE_CHANGE',
      },
      ...list(snapshot, 'movements'),
    ];
    mergeById(snapshot, 'animals', Number(animal.id), {
      zoneId: body.destinationZoneId,
      zone: zoneName(body.destinationZoneId),
      feedingPlanId:
        zones.find((zone) => Number(zone.id) === Number(body.destinationZoneId))?.feedingPlanId ??
        null,
      feedingPlan:
        zones.find((zone) => Number(zone.id) === Number(body.destinationZoneId))?.feedingPlan ??
        null,
    });
    snapshot.zones = zones.map((zone) => ({
      ...zone,
      occupancy:
        Number(zone.occupancy ?? 0) -
        (Number(zone.id) === Number(animal.zoneId) ? 1 : 0) +
        (Number(zone.id) === Number(body.destinationZoneId) ? 1 : 0),
    }));
    return;
  }

  if (item.method === 'POST' && path === '/owner/animals') {
    const created = ((body.animals as Row[]) ?? []).map((animal, index) => ({
      ...base,
      id: localId(item.id, index),
      code: 'Pendiente de sincronizar',
      earTag: animal.earTag,
      sex: animal.sex,
      breed: animal.breed,
      birthDate: animal.birthDate ?? null,
      estimatedValue: animal.estimatedValue ?? null,
      healthStatus: 'HEALTHY',
      zoneId: animal.zoneId ?? null,
      zone: zoneName(animal.zoneId) ?? null,
      weight: animal.initialWeight ?? null,
    }));
    snapshot.animals = [...animals, ...created];
    snapshot.zones = zones.map((zone) => ({
      ...zone,
      occupancy:
        Number(zone.occupancy ?? 0) +
        created.filter((animal) => Number(animal.zoneId) === Number(zone.id)).length,
    }));
    return;
  }
  if (item.method === 'POST' && /^\/owner\/animals\/-?\d+\/(delete|mark-sold)$/.test(path)) {
    snapshot.animals = animals.filter((animal) => Number(animal.id) !== pathId(path));
    return;
  }
  if (item.method === 'POST' && path === '/owner/zones') {
    snapshot.zones = [
      ...zones,
      {
        ...base,
        id: localId(item.id),
        name: body.name,
        zoneType: body.zoneType,
        capacity: body.capacity ?? null,
        description: body.description ?? null,
        occupancy: 0,
      },
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/ranches') {
    snapshot.ranches = [
      ...list(snapshot, 'ranches'),
      {
        _pending: true,
        organizationId: snapshot.context?.organizationId,
        ranchId: localId(item.id),
        ranchName: body.name,
        country: body.country,
        department: body.department ?? null,
        city: body.city ?? null,
        surface: body.surface ?? null,
        productionType: body.productionType,
      },
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/finances') {
    snapshot.finances = [
      {
        ...base,
        id: localId(item.id),
        category: body.category,
        type: body.type,
        amount: body.amount,
        currency: body.currency,
        transactionDate: body.date,
        description: body.description ?? null,
      },
      ...list(snapshot, 'finances'),
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/inventory') {
    snapshot.inventory = [
      ...list(snapshot, 'inventory'),
      {
        ...base,
        id: localId(item.id),
        code: body.code,
        name: body.name,
        category: body.category === 'OTHER' ? (body.customCategory ?? 'Otro') : body.category,
        unit: body.unit,
        quantity: body.quantity ?? 0,
        minimumStock: body.minimumStock ?? null,
        unitCost: body.unitCost ?? null,
        description: body.description ?? null,
        expirationDate: null,
      },
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/vaccinations') {
    snapshot.vaccinations = [
      {
        ...base,
        id: localId(item.id),
        code: animalCode(body.animalId),
        vaccine: body.vaccineName,
        applicationDate: body.applicationDate,
        nextDoseDate: body.nextDoseDate ?? null,
        dose: body.dose,
        doseUnit: 'mL',
        route: body.route ?? null,
        observations: body.observations ?? null,
      },
      ...list(snapshot, 'vaccinations'),
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/treatments') {
    const names = (body.treatmentNames as string[]) ?? [];
    snapshot.treatments = [
      ...names.map((name, index) => ({
        ...base,
        id: localId(item.id, index),
        code: animalCode(body.animalId),
        name,
        description: body.description ?? null,
        startDate: body.startDate,
        expectedEndDate: body.endDate ?? null,
        status: body.status,
      })),
      ...list(snapshot, 'treatments'),
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/field-reports') {
    snapshot.fieldReports = [
      {
        ...base,
        id: localId(item.id),
        description: body.description,
        imageData: body.imageData ?? null,
        createdAt: new Date(item.createdAt).toISOString(),
        author: 'Tú (sin conexión)',
      },
      ...list(snapshot, 'fieldReports'),
    ];
    return;
  }
  if (item.method === 'POST' && path === '/owner/feeding-plans') {
    snapshot.feedingPlans = [
      {
        ...base,
        id: localId(item.id),
        name: body.name,
        description: body.description ?? null,
        objective: body.objective,
        startDate: body.startDate ?? null,
        endDate: body.endDate ?? null,
        status: 'ACTIVE',
        items: [],
        zones: [],
      },
      ...list(snapshot, 'feedingPlans'),
    ];
    return;
  }
  if (item.method === 'PUT' && /^\/owner\/feeding-plans\/-?\d+$/.test(path)) {
    mergeById(snapshot, 'feedingPlans', pathId(path), {
      name: body.name,
      description: body.description ?? null,
      objective: body.objective,
      startDate: body.startDate ?? null,
      endDate: body.endDate ?? null,
      status: body.status,
    });
    return;
  }
  if (item.method === 'POST' && path === '/owner/notifications/read') {
    snapshot.notifications = list(snapshot, 'notifications').map((row) => ({ ...row, isRead: 1 }));
    return;
  }
  if (item.method === 'PUT' && /^\/owner\/weights\/-?\d+$/.test(path)) {
    const weights = list(snapshot, 'weights');
    const previous = weights.find((row) => Number(row.id) === pathId(path));
    snapshot.weights = [
      {
        ...previous,
        ...base,
        id: localId(item.id),
        weight: body.weight,
        weighingDate: body.date,
        method: body.method,
        responsible: 'Tú (sin conexión)',
        createdBy: userId,
      },
      ...weights,
    ];
    mergeById(snapshot, 'animals', Number(previous?.animalId), { weight: body.weight });
    return;
  }
  if (item.method === 'POST' && path === '/owner/weights') {
    const animal = animals.find((row) => Number(row.id) === Number(body.animalId));
    snapshot.weights = [
      {
        ...base,
        id: localId(item.id),
        animalId: body.animalId,
        code: animal?.code,
        earTag: animal?.earTag,
        weight: body.weight,
        weighingDate: body.date,
        method: body.method,
        responsible: 'Tú (sin conexión)',
      },
      ...list(snapshot, 'weights'),
    ];
    mergeById(snapshot, 'animals', Number(body.animalId), { weight: body.weight });
    return;
  }
  const record = /^\/owner\/records\/(\w+)\/(-?\d+)$/.exec(path);
  if (item.method === 'PUT' && record) {
    const [, entity, rawId] = record;
    const id = Number(rawId);
    if (entity === 'animals')
      mergeById(snapshot, 'animals', id, {
        earTag: body.earTag,
        sex: body.sex,
        breed: body.breed,
        birthDate: body.birthDate,
        estimatedValue: body.estimatedValue,
        zoneId: body.zoneId,
        zone: body.zoneId !== undefined ? zoneName(body.zoneId) : undefined,
      });
    else if (entity === 'ranches')
      mergeById(
        snapshot,
        'ranches',
        id,
        {
          ranchName: body.name,
          department: body.department,
          city: body.city,
          surface: body.surface,
          productionType: body.productionType,
        },
        'ranchId',
      );
    else if (entity === 'finances')
      mergeById(snapshot, 'finances', id, {
        category: body.category,
        type: body.type,
        amount: body.amount,
        currency: body.currency,
        transactionDate: body.date,
        description: body.description,
      });
    else {
      // Resto de registros: se actualizan los campos que la fila ya tiene.
      const key = entity === 'feeding' ? 'feedingPlans' : (entity as string);
      snapshot[key] = list(snapshot, key).map((row) =>
        Number(row.id) === id
          ? {
              ...row,
              ...Object.fromEntries(Object.entries(body).filter(([field]) => field in row)),
              _pending: true,
            }
          : row,
      );
    }
  }
}

export function applyPendingChanges<T>(snapshot: T, items: OutboxItem[], userId: number): T {
  const result = JSON.parse(JSON.stringify(snapshot)) as OwnerSnapshot;
  for (const item of items) {
    try {
      apply(result, item, userId);
    } catch {
      // Un cambio que no se pueda representar no debe impedir ver el resto de los datos.
    }
  }
  return result as T;
}
