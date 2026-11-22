import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { Beef, DollarSign, MapPin, Pencil, Plus, Trash2, Wheat, X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { type FeedingObjective } from '../../models/feeding.model';
import { feedingApi } from '../../controllers/feeding.controller';
import type { OwnerData } from '../../models/owner.model';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { MetricTile } from '../../components/ui/MetricTile';
import { SelectField } from '../../components/ui/SelectField';
import { text, num, formatDate, money } from '../../utils/format';
import {
  cattleRationRange,
  dailyConsumptionByItem,
  feedableInventory,
  feedingObjectives,
  feedingStatuses,
  feedingZoneCount,
  massToKg,
  objectiveLabel,
  planHeadcount,
  planItems,
  planZones,
  quantity,
} from '../../utils/feeding';
import { spacing, radius } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

export function FeedingScreen() {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user } = useAuth();
  const [editing, setEditing] = useState<Record<string, unknown> | 'new' | null>(null);

  const canWrite = user?.role === 'FIELD_COLLABORATOR';
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data &&
          (() => {
            const active = data.feedingPlans.filter((plan) => plan.status === 'ACTIVE');
            const fedAnimals = active.reduce((sum, plan) => sum + planHeadcount(plan), 0);
            const dailyCost = active.reduce(
              (sum, plan) =>
                sum +
                planItems(plan).reduce(
                  (total, item) => total + item.dailyQuantity * item.unitCost,
                  0,
                ) *
                  feedingZoneCount(plan),
              0,
            );
            const consumption = dailyConsumptionByItem(data);
            const coverage = data.inventory.filter((item) => consumption.has(num(item.id)));
            return (
              <ScrollView contentContainerStyle={styles.content}>
                {canWrite && (
                  <Button
                    icon={Wheat}
                    label="Registrar plan de alimentación"
                    onPress={() => setEditing('new')}
                  />
                )}
                <View style={styles.metrics}>
                  <MetricTile label="Planes activos" icon={Wheat} value={active.length} />
                  <MetricTile
                    label="Zonas con plan"
                    icon={MapPin}
                    value={data.zones.filter((zone) => zone.feedingPlanId).length}
                  />
                  <MetricTile label="Animales alimentados" icon={Beef} value={fedAnimals} />
                  <MetricTile label="Costo diario" icon={DollarSign} value={money(dailyCost)} />
                </View>

                <Card>
                  <Text style={typography.h2}>Planes de alimentación</Text>
                  {data.feedingPlans.length ? (
                    data.feedingPlans.map((plan) => {
                      const zones = planZones(plan);
                      const items = planItems(plan);
                      const own = canWrite && num(plan.createdBy) === user?.id;
                      return (
                        <View key={text(plan.id)} style={styles.row}>
                          <View style={styles.rowHeader}>
                            <Text style={styles.rowTitle}>{text(plan.name)}</Text>
                            <Badge>{text(plan.status, 'ACTIVE')}</Badge>
                          </View>
                          <Text style={styles.meta}>{objectiveLabel(plan.objective)}</Text>
                          <View style={styles.chips}>
                            {zones.length ? (
                              zones.map((zone) => (
                                <View key={zone.zoneId} style={styles.chip}>
                                  <Text style={styles.chipText}>
                                    {zone.name} · {zone.headcount}
                                  </Text>
                                </View>
                              ))
                            ) : (
                              <Text style={styles.meta}>Todo el rancho</Text>
                            )}
                          </View>
                          {items.length ? (
                            items.map((item) => (
                              <Text key={item.inventoryItemId} style={styles.meta}>
                                {item.name}: {quantity(item.dailyQuantity, item.unit)} por
                                corral/día
                              </Text>
                            ))
                          ) : (
                            <Text style={styles.meta}>—</Text>
                          )}
                          <Text style={styles.meta}>
                            Inicio {formatDate(plan.startDate)} · Fin {formatDate(plan.endDate)}
                          </Text>
                          {own && (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={Pencil}
                              label="Editar plan"
                              onPress={() => setEditing(plan)}
                            />
                          )}
                        </View>
                      );
                    })
                  ) : (
                    <Text style={styles.empty}>No hay planes de alimentación registrados.</Text>
                  )}
                </Card>

                <Card>
                  <Text style={typography.h2}>Cobertura de alimentos</Text>
                  {coverage.length ? (
                    coverage.map((item) => {
                      const perDay = consumption.get(num(item.id)) ?? 0;
                      const days = perDay > 0 ? Math.floor(num(item.quantity) / perDay) : null;
                      return (
                        <View key={text(item.id)} style={styles.row}>
                          <View style={styles.rowHeader}>
                            <Text style={styles.rowTitle}>{text(item.name)}</Text>
                            {days === null ? (
                              <Text style={styles.meta}>—</Text>
                            ) : days <= 3 ? (
                              <Badge>LOW_STOCK</Badge>
                            ) : (
                              <Badge>{`${days} día(s)`}</Badge>
                            )}
                          </View>
                          <Text style={styles.meta}>
                            Stock {quantity(num(item.quantity), text(item.unit, ''))} · Consumo/día{' '}
                            {quantity(perDay, text(item.unit, ''))}
                          </Text>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={styles.empty}>Sin registros disponibles.</Text>
                  )}
                </Card>

                <Card>
                  <Text style={typography.h2}>Consumo registrado</Text>
                  {data.feedingRecords?.length ? (
                    data.feedingRecords.slice(0, 30).map((record, index) => (
                      <View key={`${text(record.id)}-${index}`} style={styles.row}>
                        <View style={styles.rowHeader}>
                          <Text style={styles.rowTitle}>{text(record.item)}</Text>
                          <Text style={styles.rowValue}>{money(record.cost)}</Text>
                        </View>
                        <Text style={styles.meta}>
                          {formatDate(`${text(record.recordDate)}T00:00:00`)} · {text(record.zone)}{' '}
                          · {quantity(num(record.quantity), text(record.unit, ''))}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.empty}>Sin registros disponibles.</Text>
                  )}
                </Card>
              </ScrollView>
            );
          })()}
      </AsyncState>

      {data && editing && (
        <FeedingPlanForm
          data={data}
          plan={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </View>
  );
}

/** Formulario del plan: alimentos del inventario con su ración por corral y corrales elegidos. */
function FeedingPlanForm({
  data,
  plan,
  onClose,
  onSaved,
}: {
  data: OwnerData;
  plan?: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token } = useAuth();
  const foods = feedableInventory(data);
  const [form, setForm] = useState({
    name: text(plan?.name, ''),
    objective: text(plan?.objective, 'MAINTENANCE'),
    startDate: String(plan?.startDate ?? '').slice(0, 10),
    endDate: String(plan?.endDate ?? '').slice(0, 10),
    status: text(plan?.status, 'ACTIVE'),
    description: text(plan?.description, ''),
  });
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
  const [notice, setNotice] = useState<string | null>(null);

  const selectedZones = data.zones.filter((zone) => zoneIds.includes(num(zone.id)));
  const populated = selectedZones.filter((zone) => num(zone.occupancy) > 0);
  const headcount = selectedZones.reduce((sum, zone) => sum + num(zone.occupancy), 0);
  const search = foodSearch.trim().toLocaleLowerCase();
  const filteredFoods = foods.filter((item) =>
    `${text(item.name)} ${text(item.code)}`.toLocaleLowerCase().includes(search),
  );
  const updateRow = (index: number, change: Partial<(typeof rows)[number]>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));

  const submit = async () => {
    if (!token) return;
    const fail = (message: string) => setNotice(message);
    if (form.name.trim().length < 2) return fail('El nombre del plan es obligatorio.');
    const items = rows
      .filter((row) => row.inventoryItemId && Number(row.dailyQuantity) > 0)
      .map((row) => ({
        inventoryItemId: Number(row.inventoryItemId),
        dailyQuantity: Number(row.dailyQuantity),
      }));
    if (!items.length) return fail('Agrega al menos un alimento con su ración diaria.');
    for (const item of items) {
      const food = foods.find((candidate) => num(candidate.id) === item.inventoryItemId);
      const unit = text(food?.unit, '');
      const range = cattleRationRange(unit);
      if (item.dailyQuantity < range.min)
        return fail(
          `El consumo de ${text(food?.name)} debe ser de al menos ${quantity(range.min, unit)} por corral al día.`,
        );
      const crowded = populated.find(
        (zone) => item.dailyQuantity > range.max * num(zone.occupancy),
      );
      if (crowded)
        return fail(
          `${text(crowded.name)} tiene ${num(crowded.occupancy)} animal(es): el consumo de ${text(food?.name)} no puede superar ${quantity(range.max * num(crowded.occupancy), unit)} al día.`,
        );
    }
    const totalKg = items.reduce((sum, item) => {
      const unit = text(foods.find((f) => num(f.id) === item.inventoryItemId)?.unit, '');
      return sum + item.dailyQuantity * (massToKg[unit] ?? 0);
    }, 0);
    const overfed = populated.find((zone) => totalKg > 80 * num(zone.occupancy));
    if (overfed)
      return fail(
        `El plan suma ${quantity(totalKg, 'kg')} al día y ${text(overfed.name)} tiene ${num(overfed.occupancy)} animal(es); un bovino no consume más de 80 kg diarios.`,
      );
    if (!zoneIds.length) return fail('Selecciona al menos una zona o corral para el plan.');

    const input = {
      ranchId: num(data.context?.ranchId),
      name: form.name.trim(),
      objective: form.objective as FeedingObjective,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      description: form.description.trim() || undefined,
      status: plan ? form.status : undefined,
      items,
      zoneIds,
    };
    setSaving(true);
    setNotice(null);
    try {
      const result = plan
        ? await feedingApi.update(token, num(plan.id), input)
        : await feedingApi.create(token, input);
      Alert.alert('Listo', result.message);
      onSaved();
      onClose();
    } catch (caught) {
      setNotice(getFormError(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={() => !saving && onClose()}>
      <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
        <View style={styles.modalHeader}>
          <Text style={[typography.h1, { flex: 1 }]}>
            {plan ? 'Editar plan de alimentación' : 'Registrar plan de alimentación'}
          </Text>
          <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Cerrar">
            <X size={22} color={colors.text} />
          </Pressable>
        </View>
        {notice && <Notice kind="error" message={notice} />}
        <TextField
          label="Nombre del plan *"
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          placeholder="Ej. Engorde corral norte"
          maxLength={150}
        />
        <SelectField
          label="Objetivo *"
          value={form.objective}
          options={feedingObjectives.map(([value, label]) => ({ value, label }))}
          onChange={(objective) => setForm((f) => ({ ...f, objective }))}
        />
        <TextField
          label="Fecha inicial (AAAA-MM-DD)"
          value={form.startDate}
          maxDate={form.endDate || undefined}
          onChangeText={(startDate) => setForm((f) => ({ ...f, startDate }))}
          placeholder="2026-09-20"
        />
        <TextField
          label="Fecha final (AAAA-MM-DD)"
          value={form.endDate}
          minDate={form.startDate || undefined}
          onChangeText={(endDate) => setForm((f) => ({ ...f, endDate }))}
          placeholder="2026-10-20"
        />
        {plan && (
          <SelectField
            label="Estado"
            value={form.status}
            options={feedingStatuses.map(([value, label]) => ({ value, label }))}
            onChange={(value) => setForm((f) => ({ ...f, status: value }))}
          />
        )}
        <TextField
          label="Descripción"
          value={form.description}
          onChangeText={(description) => setForm((f) => ({ ...f, description }))}
          multiline
          maxLength={2000}
        />

        <View style={styles.fieldset}>
          <Text style={styles.legend}>Consumo diario por corral *</Text>
          {foods.length ? (
            <>
              <TextField
                label="Buscar alimento"
                value={foodSearch}
                onChangeText={setFoodSearch}
                placeholder="Nombre o código"
                hint="Busca un alimento por su nombre o código."
                multiline={false}
              />
              {search !== '' && (
                <View style={styles.suggestions} accessibilityLabel="Sugerencias de alimentos">
                  {filteredFoods.length ? (
                    filteredFoods.map((item) => {
                      const added = rows.some((row) => row.inventoryItemId === text(item.id));
                      return (
                        <View key={text(item.id)} style={styles.suggestion}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowTitle}>{text(item.name)}</Text>
                            <Text style={styles.meta}>
                              Código: {text(item.code, '—')} · Stock{' '}
                              {quantity(num(item.quantity), text(item.unit, ''))}
                            </Text>
                          </View>
                          <Button
                            size="sm"
                            variant="soft"
                            icon={Plus}
                            label={added ? 'Agregado' : 'Agregar'}
                            disabled={added}
                            onPress={() => {
                              setRows((current) => [
                                ...current,
                                { inventoryItemId: text(item.id), dailyQuantity: '' },
                              ]);
                              setFoodSearch('');
                            }}
                          />
                        </View>
                      );
                    })
                  ) : (
                    <Text style={styles.meta}>
                      No se encontraron alimentos con ese nombre o código.
                    </Text>
                  )}
                </View>
              )}
              {rows.map((row, index) => {
                const food = foods.find((item) => text(item.id) === row.inventoryItemId);
                const unit = text(food?.unit, '');
                const range = cattleRationRange(unit);
                const perCorral = Number(row.dailyQuantity);
                const perDay = perCorral * populated.length;
                const perAnimal = populated.map((zone) => perCorral / num(zone.occupancy));
                return (
                  <View key={index} style={styles.foodRow}>
                    <SelectField
                      label="Alimento del inventario"
                      value={row.inventoryItemId}
                      searchable
                      options={foods.map((item) => ({
                        value: text(item.id),
                        label: `${text(item.name)} · stock ${quantity(num(item.quantity), text(item.unit, ''))}`,
                      }))}
                      onChange={(inventoryItemId) => updateRow(index, { inventoryItemId })}
                    />
                    <View style={styles.foodQuantity}>
                      <View style={{ flex: 1 }}>
                        <TextField
                          label={`Consumo diario por corral (${unit || 'cantidad'})`}
                          value={row.dailyQuantity}
                          onChangeText={(dailyQuantity) => updateRow(index, { dailyQuantity })}
                          keyboardType="decimal-pad"
                          placeholder={`Por corral al día (${unit})`}
                        />
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Quitar alimento"
                        disabled={rows.length === 1}
                        onPress={() => setRows((current) => current.filter((_, i) => i !== index))}
                        style={[styles.removeButton, rows.length === 1 && { opacity: 0.4 }]}
                      >
                        <Trash2 size={18} color={colors.danger} />
                      </Pressable>
                    </View>
                    <Text style={styles.meta}>
                      {perDay > 0
                        ? `${populated.length} corral(es) consumen ${quantity(perDay, unit)}/día · ≈ ${quantity(Math.min(...perAnimal), unit)}${perAnimal.length > 1 && Math.max(...perAnimal) !== Math.min(...perAnimal) ? ` a ${quantity(Math.max(...perAnimal), unit)}` : ''} por animal · el stock alcanza ${Math.floor(num(food?.quantity) / perDay)} día(s)`
                        : `Cantidad que consume cada corral por día. Marca corrales con animales para ver cuánto le toca a cada vaca (un bovino come entre ${quantity(range.min, unit)} y ${quantity(range.max, unit)}).`}
                    </Text>
                  </View>
                );
              })}
              <Button
                size="sm"
                variant="secondary"
                icon={Plus}
                label="Agregar alimento"
                disabled={
                  !filteredFoods.some(
                    (item) => !rows.some((row) => row.inventoryItemId === text(item.id)),
                  )
                }
                onPress={() =>
                  setRows((current) => [
                    ...current,
                    {
                      inventoryItemId: text(
                        filteredFoods.find(
                          (item) => !current.some((row) => row.inventoryItemId === text(item.id)),
                        )?.id,
                        '',
                      ),
                      dailyQuantity: '',
                    },
                  ])
                }
              />
            </>
          ) : (
            <Text style={styles.meta}>
              Primero registra alimentos en el Inventario para poder armar el plan.
            </Text>
          )}
        </View>

        <View style={styles.fieldset}>
          <Text style={styles.legend}>Zonas o corrales que reciben el plan *</Text>
          {data.zones.length ? (
            data.zones.map((zone) => {
              const id = num(zone.id);
              const takenBy =
                zone.feedingPlanId && num(zone.feedingPlanId) !== num(plan?.id)
                  ? text(zone.feedingPlan)
                  : '';
              const checked = zoneIds.includes(id);
              return (
                <Pressable
                  key={id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked, disabled: Boolean(takenBy) }}
                  disabled={Boolean(takenBy)}
                  onPress={() =>
                    setZoneIds((current) =>
                      checked ? current.filter((value) => value !== id) : [...current, id],
                    )
                  }
                  style={[
                    styles.zoneOption,
                    checked && styles.zoneOptionActive,
                    takenBy ? { opacity: 0.5 } : null,
                  ]}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxActive]}>
                    {checked && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {text(zone.name)} · {num(zone.occupancy)} animal(es)
                    </Text>
                    {takenBy !== '' && <Text style={styles.meta}>Plan: {takenBy}</Text>}
                  </View>
                </Pressable>
              );
            })
          ) : (
            <Text style={styles.meta}>El rancho todavía no tiene zonas o corrales.</Text>
          )}
        </View>

        <Text style={styles.meta}>
          Cada corral con animales consume la cantidad indicada todos los días y se descuenta del
          inventario. Animales en los corrales elegidos: {headcount}.
        </Text>
        <View style={styles.footerButtons}>
          <View style={{ flex: 1 }}>
            <Button label="Cancelar" variant="secondary" onPress={onClose} disabled={saving} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Guardar"
              loading={saving}
              disabled={!foods.length}
              onPress={() => void submit()}
            />
          </View>
        </View>
      </ScrollView>
    </Modal>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    metrics: { ...ui.metrics, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
    row: {
      gap: 4,
      paddingTop: spacing.s3,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    rowHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.s2,
    },
    rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text, flexShrink: 1 },
    rowValue: { fontSize: 14, fontWeight: '700', color: colors.text },
    meta: { fontSize: 13, color: colors.muted, lineHeight: 18 },
    empty: { fontSize: 14, color: colors.muted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.green50,
      borderWidth: 1,
      borderColor: colors.softBorder,
    },
    chipText: { fontSize: 12, fontWeight: '600', color: colors.softText },
    modalPage: ui.modalPage,
    modalContent: ui.modalContent,
    modalHeader: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.s2,
    },
    fieldset: {
      gap: spacing.s3,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    legend: { fontSize: 14, fontWeight: '700', color: colors.text },
    suggestions: {
      gap: spacing.s2,
      padding: spacing.s2,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceMuted,
    },
    suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
    foodRow: {
      gap: spacing.s2,
      paddingTop: spacing.s3,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    foodQuantity: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s2 },
    removeButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    zoneOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      minHeight: 48,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    zoneOptionActive: { borderColor: colors.green600, backgroundColor: colors.green50 },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
    checkmark: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
    footerButtons: { flexDirection: 'row', gap: spacing.s2 },
  });
