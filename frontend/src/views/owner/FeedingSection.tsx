import { feedingObjectives } from '../../models/feeding-plan.model';
import type { OwnerData } from '../../models/owner-dashboard.model';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import type { Notice, ModuleActionProps } from './module-types';
import {
  feedableInventory,
  planItems,
  planZones,
  cattleRationRange,
  quantity,
  massToKg,
  planHeadcount,
  feedingZoneCount,
  dailyConsumptionByItem,
} from '../../models/feeding-plan.model';
import { useState, type FormEvent } from 'react';
import { text, num, money, date } from '../../utils/owner-format';
import { getFormError } from '../../controllers/form-error.controller';
import styles from './OwnerDashboard.module.css';
import {
  X,
  Search,
  Plus,
  Trash2,
  LoaderCircle,
  Save,
  Wheat,
  MapPin,
  Beef,
  DollarSign,
  Pencil,
} from 'lucide-react';
import { persistentSession } from '../../models/session.model';
import { Metrics, Metric, Card, Table, Status } from './DashboardWidgets';

const feedingStatuses = [
  ['ACTIVE', 'Activo'],
  ['PAUSED', 'Pausado'],
  ['COMPLETED', 'Finalizado'],
  ['CANCELLED', 'Cancelado'],
] as const;

function FeedingPlanForm({
  data,
  plan,
  onClose,
  onSaved,
  notify,
}: {
  data: OwnerData;
  plan?: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
  notify: (notice: Notice) => void;
}) {
  const foods = feedableInventory(data);
  const [rows, setRows] = useState(() =>
    plan
      ? planItems(plan).map((item) => ({
          inventoryItemId: String(item.inventoryItemId),
          dailyQuantity: String(item.dailyQuantity),
        }))
      : [{ inventoryItemId: text(foods[0]?.id, ''), dailyQuantity: '' }],
  );
  const [zoneIds, setZoneIds] = useState<number[]>(() =>
    planZones(plan).map((zone) => zone.zoneId),
  );
  const [foodSearch, setFoodSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const selectedZones = data.zones.filter((zone) => zoneIds.includes(num(zone.id)));
  const populated = selectedZones.filter((zone) => num(zone.occupancy) > 0);
  const headcount = selectedZones.reduce((sum, zone) => sum + num(zone.occupancy), 0);
  const normalizedFoodSearch = foodSearch.trim().toLocaleLowerCase();
  const filteredFoods = foods.filter((item) =>
    `${text(item.name)} ${text(item.code)}`.toLocaleLowerCase().includes(normalizedFoodSearch),
  );
  const updateRow = (index: number, change: Partial<(typeof rows)[number]>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const items = rows
      .filter((row) => row.inventoryItemId && Number(row.dailyQuantity) > 0)
      .map((row) => ({
        inventoryItemId: Number(row.inventoryItemId),
        dailyQuantity: Number(row.dailyQuantity),
      }));
    if (!items.length) {
      notify({ kind: 'error', message: 'Agrega al menos un alimento con su ración diaria.' });
      return;
    }
    for (const item of items) {
      const food = foods.find((candidate) => num(candidate.id) === item.inventoryItemId);
      const unit = text(food?.unit, '');
      const range = cattleRationRange(unit);
      if (item.dailyQuantity < range.min) {
        notify({
          kind: 'error',
          message: `El consumo de ${text(food?.name)} debe ser de al menos ${quantity(range.min, unit)} por corral al día.`,
        });
        return;
      }
      const crowded = populated.find(
        (zone) => item.dailyQuantity > range.max * num(zone.occupancy),
      );
      if (crowded) {
        notify({
          kind: 'error',
          message: `${text(crowded.name)} tiene ${num(crowded.occupancy)} animal(es): el consumo de ${text(food?.name)} no puede superar ${quantity(range.max * num(crowded.occupancy), unit)} al día.`,
        });
        return;
      }
    }
    const totalKg = items.reduce((sum, item) => {
      const unit = text(foods.find((f) => num(f.id) === item.inventoryItemId)?.unit, '');
      return sum + item.dailyQuantity * (massToKg[unit] ?? 0);
    }, 0);
    const overfed = populated.find((zone) => totalKg > 80 * num(zone.occupancy));
    if (overfed) {
      notify({
        kind: 'error',
        message: `El plan suma ${quantity(totalKg, 'kg')} al día y ${text(overfed.name)} tiene ${num(overfed.occupancy)} animal(es); un bovino no consume más de 80 kg diarios.`,
      });
      return;
    }
    if (!zoneIds.length) {
      notify({ kind: 'error', message: 'Selecciona al menos una zona o corral para el plan.' });
      return;
    }
    const optional = (name: string) => text(form.get(name), '') || undefined;
    const input = {
      ranchId: num(data.context?.ranchId),
      name: text(form.get('name'), ''),
      objective: text(form.get('objective')),
      startDate: optional('startDate'),
      endDate: optional('endDate'),
      description: optional('description'),
      status: plan ? optional('status') : undefined,
      items,
      zoneIds,
    };
    setSaving(true);
    try {
      const result = plan
        ? await ownerDashboardApi.createRoleRecord(`feeding-plans/${text(plan.id)}`, input, 'put')
        : await ownerDashboardApi.createRoleRecord('feeding-plans', input);
      notify({ kind: 'success', message: result.message });
      onSaved();
      onClose();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div
      role="presentation"
      className={styles.modalBackdrop}
      onMouseDown={() => !saving && onClose()}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feeding-plan-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="feeding-plan-title">
            {plan ? 'Editar plan de alimentación' : 'Registrar plan de alimentación'}
          </h2>
          <button type="button" aria-label="Cerrar" onClick={onClose}>
            <X />
          </button>
        </header>
        <form onSubmit={submit}>
          <div className={styles.formGrid}>
            <label>
              Nombre del plan *
              <input
                name="name"
                required
                minLength={2}
                maxLength={150}
                defaultValue={text(plan?.name, '')}
                placeholder="Ej. Engorde corral norte"
              />
            </label>
            <label>
              Objetivo *
              <select name="objective" required defaultValue={text(plan?.objective, 'MAINTENANCE')}>
                {feedingObjectives.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fecha inicial
              <input
                name="startDate"
                type="date"
                defaultValue={String(plan?.startDate ?? '').slice(0, 10)}
              />
            </label>
            <label>
              Fecha final
              <input
                name="endDate"
                type="date"
                defaultValue={String(plan?.endDate ?? '').slice(0, 10)}
              />
            </label>
            {plan && (
              <label>
                Estado
                <select name="status" defaultValue={text(plan.status, 'ACTIVE')}>
                  {feedingStatuses.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={styles.fullField}>
              Descripción
              <textarea
                name="description"
                maxLength={2000}
                rows={2}
                defaultValue={text(plan?.description, '')}
              />
            </label>
            <fieldset className={styles.choiceField}>
              <legend>Consumo diario por corral *</legend>
              {foods.length ? (
                <div className={styles.feedingRows}>
                  <div className={styles.search}>
                    <Search size={18} aria-hidden="true" />
                    <input
                      type="search"
                      value={foodSearch}
                      onChange={(event) => setFoodSearch(event.target.value)}
                      placeholder="Buscar alimento por nombre o código"
                      aria-label="Buscar alimento"
                    />
                  </div>
                  {normalizedFoodSearch && (
                    <div
                      className={styles.foodSuggestions}
                      role="listbox"
                      aria-label="Sugerencias de alimentos"
                    >
                      {filteredFoods.length ? (
                        filteredFoods.map((item) => {
                          const isAdded = rows.some((row) => row.inventoryItemId === text(item.id));
                          return (
                            <div
                              className={styles.foodSuggestion}
                              role="option"
                              key={text(item.id)}
                            >
                              <span>
                                <strong>{text(item.name)}</strong>
                                <small>
                                  Código: {text(item.code, '—')} · Stock{' '}
                                  {quantity(num(item.quantity), text(item.unit, ''))}
                                </small>
                              </span>
                              <button
                                type="button"
                                disabled={isAdded}
                                onClick={() => {
                                  setRows((current) => [
                                    ...current,
                                    { inventoryItemId: text(item.id), dailyQuantity: '' },
                                  ]);
                                  setFoodSearch('');
                                }}
                              >
                                <Plus size={16} />
                                {isAdded ? 'Agregado' : 'Agregar'}
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <p>No se encontraron alimentos con ese nombre o código.</p>
                      )}
                    </div>
                  )}
                  {rows.map((row, index) => {
                    const food = foods.find((item) => text(item.id) === row.inventoryItemId);
                    const rowFoods = filteredFoods.some(
                      (item) => text(item.id) === row.inventoryItemId,
                    )
                      ? filteredFoods
                      : food
                        ? [food, ...filteredFoods]
                        : filteredFoods;
                    const unit = text(food?.unit, '');
                    const range = cattleRationRange(unit);
                    const perCorral = Number(row.dailyQuantity);
                    const perDay = perCorral * populated.length;
                    const perAnimal = populated.map((zone) => perCorral / num(zone.occupancy));
                    return (
                      <div className={styles.feedingRow} key={index}>
                        <select
                          aria-label="Alimento del inventario"
                          value={row.inventoryItemId}
                          onChange={(event) =>
                            updateRow(index, { inventoryItemId: event.target.value })
                          }
                        >
                          {rowFoods.map((item) => (
                            <option value={text(item.id)} key={text(item.id)}>
                              {text(item.name)} · stock{' '}
                              {quantity(num(item.quantity), text(item.unit, ''))}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label="Consumo diario por corral"
                          type="number"
                          min={range.min}
                          step="any"
                          required
                          value={row.dailyQuantity}
                          placeholder={`Por corral al día (${unit})`}
                          onChange={(event) =>
                            updateRow(index, { dailyQuantity: event.target.value })
                          }
                        />
                        <button
                          type="button"
                          className={styles.deleteIconButton}
                          aria-label="Quitar alimento"
                          disabled={rows.length === 1}
                          onClick={() =>
                            setRows((current) => current.filter((_, i) => i !== index))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                        <span className={styles.cellSecondary}>
                          {perDay > 0
                            ? `${populated.length} corral(es) consumen ${quantity(perDay, unit)}/día · ≈ ${quantity(Math.min(...perAnimal), unit)}${perAnimal.length > 1 && Math.max(...perAnimal) !== Math.min(...perAnimal) ? ` a ${quantity(Math.max(...perAnimal), unit)}` : ''} por animal · el stock alcanza ${Math.floor(num(food?.quantity) / perDay)} día(s)`
                            : `Cantidad que consume cada corral por día. Marca corrales con animales para ver cuánto le toca a cada vaca (un bovino come entre ${quantity(range.min, unit)} y ${quantity(range.max, unit)}).`}
                        </span>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    className={styles.addRowButton}
                    disabled={
                      !filteredFoods.some(
                        (item) => !rows.some((row) => row.inventoryItemId === text(item.id)),
                      )
                    }
                    onClick={() =>
                      setRows((current) => [
                        ...current,
                        {
                          inventoryItemId: text(
                            filteredFoods.find(
                              (item) =>
                                !current.some((row) => row.inventoryItemId === text(item.id)),
                            )?.id,
                            '',
                          ),
                          dailyQuantity: '',
                        },
                      ])
                    }
                  >
                    <Plus size={16} />
                    Agregar alimento
                  </button>
                </div>
              ) : (
                <p className={styles.muted}>
                  Primero registra alimentos en el Inventario para poder armar el plan.
                </p>
              )}
            </fieldset>
            <fieldset className={styles.choiceField}>
              <legend>Zonas o corrales que reciben el plan *</legend>
              {data.zones.length ? (
                <div className={styles.checkboxList}>
                  {data.zones.map((zone) => {
                    const id = num(zone.id);
                    const takenBy =
                      zone.feedingPlanId && num(zone.feedingPlanId) !== num(plan?.id)
                        ? text(zone.feedingPlan)
                        : '';
                    return (
                      <label key={id} title={takenBy ? `Ya tiene el plan ${takenBy}` : undefined}>
                        <input
                          type="checkbox"
                          disabled={Boolean(takenBy)}
                          checked={zoneIds.includes(id)}
                          onChange={(event) =>
                            setZoneIds((current) =>
                              event.target.checked
                                ? [...current, id]
                                : current.filter((value) => value !== id),
                            )
                          }
                        />
                        <span>
                          {text(zone.name)} · {num(zone.occupancy)} animal(es)
                          {takenBy && (
                            <small className={styles.cellSecondary}>Plan: {takenBy}</small>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className={styles.muted}>El rancho todavía no tiene zonas o corrales.</p>
              )}
            </fieldset>
          </div>
          <p className={styles.muted}>
            Cada corral con animales consume la cantidad indicada todos los días y se descuenta del
            inventario. Animales en los corrales elegidos: {headcount}.
          </p>
          <footer>
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className={styles.primary} disabled={saving || !foods.length}>
              {saving ? <LoaderCircle className={styles.spin} /> : <Save size={17} />}Guardar
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export function Alimentacion({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const currentUserId = persistentSession.user()?.id;
  const [editing, setEditing] = useState<Record<string, unknown> | 'new' | null>(null);
  const active = data.feedingPlans.filter((plan) => plan.status === 'ACTIVE');
  const fedAnimals = active.reduce((sum, plan) => sum + planHeadcount(plan), 0);
  const dailyCost = active.reduce(
    (sum, plan) =>
      sum +
      planItems(plan).reduce((total, item) => total + item.dailyQuantity * item.unitCost, 0) *
        feedingZoneCount(plan),
    0,
  );
  const consumption = dailyConsumptionByItem(data);
  const coverage = data.inventory.filter((item) => consumption.has(num(item.id)));
  return (
    <>
      {canWrite && (
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => setEditing('new')}>
            <Wheat size={17} />
            Registrar plan de alimentación
          </button>
        </div>
      )}
      <Metrics>
        <Metric label="PLANES ACTIVOS" value={String(active.length)} Icon={Wheat} />
        <Metric
          label="ZONAS CON PLAN"
          value={String(data.zones.filter((zone) => zone.feedingPlanId).length)}
          Icon={MapPin}
        />
        <Metric label="ANIMALES ALIMENTADOS" value={String(fedAnimals)} Icon={Beef} />
        <Metric label="COSTO DIARIO" value={money(dailyCost)} Icon={DollarSign} />
      </Metrics>
      <Card className={styles.tableCard}>
        <h2>Planes de alimentación</h2>
        <Table
          headers={[
            'PLAN',
            'OBJETIVO',
            'ZONAS · ANIMALES',
            'CONSUMO POR CORRAL/DÍA',
            'INICIO',
            'FIN',
            'ESTADO',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={data.feedingPlans.map((plan) => {
            const zones = planZones(plan),
              items = planItems(plan);
            return [
              <strong>{text(plan.name)}</strong>,
              feedingObjectives.find(([value]) => value === plan.objective)?.[1] ??
                text(plan.objective),
              zones.length ? (
                <div className={styles.feedingChips}>
                  {zones.map((zone) => (
                    <span className={styles.feedingChip} key={zone.zoneId}>
                      {zone.name} · {zone.headcount}
                    </span>
                  ))}
                </div>
              ) : (
                'Todo el rancho'
              ),
              items.length
                ? items.map((item) => (
                    <span className={styles.cellSecondary} key={item.inventoryItemId}>
                      {item.name}: {quantity(item.dailyQuantity, item.unit)}
                    </span>
                  ))
                : '—',
              date(plan.startDate),
              date(plan.endDate),
              <Status>{text(plan.status)}</Status>,
              ...(canWrite && num(plan.createdBy) === currentUserId
                ? [
                    <button
                      type="button"
                      className={`${styles.primary} ${styles.iconOnly}`}
                      title="Editar plan"
                      aria-label={`Editar plan ${text(plan.name)}`}
                      onClick={() => setEditing(plan)}
                    >
                      <Pencil size={17} />
                    </button>,
                  ]
                : canWrite
                  ? ['—']
                  : []),
            ];
          })}
        />
      </Card>
      <div className={styles.twoColumns}>
        <Card>
          <h2>Cobertura de alimentos</h2>
          <Table
            headers={['ALIMENTO', 'STOCK', 'CONSUMO/DÍA', 'ALCANZA PARA']}
            rows={coverage.map((item) => {
              const perDay = consumption.get(num(item.id)) ?? 0,
                days = perDay > 0 ? Math.floor(num(item.quantity) / perDay) : null;
              return [
                text(item.name),
                quantity(num(item.quantity), text(item.unit, '')),
                quantity(perDay, text(item.unit, '')),
                days === null ? (
                  '—'
                ) : (
                  <Status>{days <= 3 ? 'Bajo stock' : `${days} día(s)`}</Status>
                ),
              ];
            })}
          />
        </Card>
        <Card>
          <h2>Consumo registrado</h2>
          <Table
            headers={['FECHA', 'ZONA', 'ALIMENTO', 'CANTIDAD', 'COSTO']}
            rows={data.feedingRecords
              .slice(0, 30)
              .map((record) => [
                date(`${text(record.recordDate)}T00:00:00`),
                text(record.zone),
                text(record.item),
                quantity(num(record.quantity), text(record.unit, '')),
                money(record.cost),
              ])}
          />
        </Card>
      </div>
      {editing && (
        <FeedingPlanForm
          data={data}
          plan={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={onChanged}
          notify={notify}
        />
      )}
    </>
  );
}
