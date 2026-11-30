import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { ownerApi } from '../../controllers/owner.controller';
import { getFormError } from '../../models/api-error.model';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { SelectField } from '../../components/ui/SelectField';
import { DateField } from '../../components/ui/DateField';
import { Notice } from '../../components/ui/Notice';
import { Card } from '../../components/ui/Card';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { spacing } from '../../theme/tokens';
import { filterMovementHistory } from '../../../../shared/movement-history';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

const nowLocal = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

export function MovementsScreen() {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const canWrite = user?.role === 'FIELD_COLLABORATOR';
  const [query, setQuery] = useState('');
  const [historyZoneId, setHistoryZoneId] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [animalId, setAnimalId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [date, setDate] = useState(nowLocal);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const selected = data?.animals.find((animal) => text(animal.id) === animalId);
  const needle = query.trim().toLocaleLowerCase('es');
  const matches = (animal: Record<string, unknown>) =>
    `${text(animal.code)} ${text(animal.earTag)} ${text(animal.breed)}`
      .toLocaleLowerCase('es')
      .includes(needle);
  const historyZone = data?.zones.find((zone) => text(zone.id) === historyZoneId);
  const visibleMovements = filterMovementHistory(data?.movements ?? [], {
    search: query,
    zoneId: historyZone ? historyZoneId : '',
    zoneName: historyZone ? text(historyZone.name) : undefined,
    from: historyFrom,
    to: historyTo,
  });
  const hasHistoryFilters = Boolean(query.trim() || historyZone || historyFrom || historyTo);
  const submit = async () => {
    if (!token || !data || !selected || saving) return;
    const parsed = new Date(date.replace(' ', 'T'));
    if (!destinationId || reason.trim().length < 2 || reason.trim().length > 255) {
      setNotice({
        kind: 'error',
        message: 'Selecciona un destino y escribe un motivo de 2 a 255 caracteres.',
      });
      return;
    }
    if (!Number.isFinite(parsed.getTime()) || parsed.getTime() > Date.now() + 5 * 60 * 1000) {
      setNotice({
        kind: 'error',
        message: 'Selecciona una fecha válida que no esté en el futuro.',
      });
      return;
    }
    const destination = data.zones.find((zone) => num(zone.id) === Number(destinationId));
    if (!destination || Number(destinationId) === num(selected.zoneId)) {
      setNotice({ kind: 'error', message: 'Selecciona una zona de destino diferente del origen.' });
      return;
    }
    if (destination.capacity != null && num(destination.occupancy) >= num(destination.capacity)) {
      setNotice({ kind: 'error', message: 'La zona o corral seleccionado alcanzó su capacidad.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await ownerApi.createMovement(token, {
        ranchId: num(data.context?.ranchId),
        animalId: num(selected.id),
        originZoneId: selected.zoneId == null ? null : num(selected.zoneId),
        destinationZoneId: Number(destinationId),
        date: parsed.toISOString(),
        reason: reason.trim(),
      });
      setAnimalId('');
      setDestinationId('');
      setReason('');
      setDate(nowLocal());
      setNotice({
        kind: 'success',
        message: 'Movimiento guardado. Si estás sin conexión, se sincronizará al reconectar.',
      });
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {notice && <Notice kind={notice.kind} message={notice.message} />}
            {canWrite && (
              <Card style={{ gap: spacing.s3 }}>
                <Text style={typography.h2}>Registrar movimiento de vacas</Text>
                <SelectField
                  label="Animal"
                  value={animalId}
                  searchable
                  disabled={saving}
                  options={data.animals.map((animal) => ({
                    value: text(animal.id),
                    label: `${text(animal.code)} · Caravana ${text(animal.earTag)} · ${text(animal.breed)}`,
                  }))}
                  onChange={(id) => {
                    setAnimalId(id);
                    setDestinationId('');
                    setDate(nowLocal());
                  }}
                />
                <TextField
                  label="Origen (solo lectura)"
                  value={text(selected?.zone, 'Sin asignar')}
                  editable={false}
                />
                <SelectField
                  label="Zona o corral de destino"
                  value={destinationId}
                  disabled={!selected || saving}
                  options={data.zones
                    .filter((zone) => num(zone.id) !== num(selected?.zoneId))
                    .map((zone) => ({
                      value: text(zone.id),
                      label: text(zone.name),
                    }))}
                  onChange={setDestinationId}
                />
                <DateField
                  label="Fecha y hora del movimiento"
                  value={date}
                  onChange={setDate}
                  disabled={saving}
                  maxDate={nowLocal().slice(0, 10)}
                />
                <TextField
                  label="Motivo"
                  value={reason}
                  onChangeText={setReason}
                  maxLength={255}
                  editable={!saving}
                />
                <Button
                  label={saving ? 'Guardando…' : 'Registrar movimiento'}
                  onPress={submit}
                  disabled={saving || !selected || !destinationId}
                />
              </Card>
            )}
            <View style={styles.metrics}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>MOVIMIENTOS</Text>
                <Text style={styles.metricValue}>{data.movements.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>ANIMALES</Text>
                <Text style={styles.metricValue}>{data.animals.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>ZONAS</Text>
                <Text style={styles.metricValue}>{data.zones.length}</Text>
              </Card>
            </View>

            <Card>
              <Text style={typography.h2}>Ocupación de zonas</Text>
              {data.zones.length ? (
                data.zones.map((zone) => {
                  const capacity = num(zone.capacity);
                  const occupancy = num(zone.occupancy);
                  const ratio = capacity > 0 ? Math.min(1, occupancy / capacity) : 0;
                  return (
                    <View key={text(zone.id)} style={styles.zoneRow}>
                      <View style={styles.zoneHeader}>
                        <Text style={styles.zoneName}>{text(zone.name)}</Text>
                        <Text style={styles.zoneValue}>
                          {occupancy}/{capacity || '—'}
                        </Text>
                      </View>
                      <View style={styles.track}>
                        <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.emptyText}>No hay zonas registradas.</Text>
              )}
            </Card>

            <Card style={{ gap: spacing.s2 }}>
              <Text style={typography.h2}>Historial</Text>
              <TextField
                label="Buscar en el historial"
                placeholder="Código, caravana o raza"
                value={query}
                onChangeText={setQuery}
              />
              <SelectField
                label="Zona de origen o destino"
                value={historyZone ? historyZoneId : ''}
                options={[
                  { value: '', label: 'Todas las zonas' },
                  ...data.zones.map((zone) => ({ value: text(zone.id), label: text(zone.name) })),
                ]}
                onChange={setHistoryZoneId}
              />
              <DateField
                label="Desde"
                value={historyFrom}
                onChange={setHistoryFrom}
                maxDate={historyTo || undefined}
              />
              <DateField
                label="Hasta"
                value={historyTo}
                onChange={setHistoryTo}
                minDate={historyFrom || undefined}
              />
              {hasHistoryFilters && (
                <Button
                  label="Limpiar filtros del historial"
                  variant="secondary"
                  onPress={() => {
                    setQuery('');
                    setHistoryZoneId('');
                    setHistoryFrom('');
                    setHistoryTo('');
                  }}
                />
              )}
              <Text style={styles.movementMeta}>
                {visibleMovements.length} de {data.movements.length} movimientos
              </Text>
              {visibleMovements.length ? (
                visibleMovements.map((m, index) => (
                  <View key={index} style={styles.movementRow}>
                    <Text style={styles.movementPrimary}>{text(m.code)}</Text>
                    <Text style={styles.movementMeta}>
                      {text(m.origin, 'Sin origen')} → {text(m.destination, 'Sin destino')}
                    </Text>
                    <Text style={styles.movementMeta}>
                      {formatDate(m.movementDate)} · {text(m.reason, 'Sin motivo')}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>
                  {hasHistoryFilters
                    ? 'No hay movimientos para estos filtros.'
                    : 'No hay movimientos registrados.'}
                </Text>
              )}
            </Card>
          </ScrollView>
        )}
      </AsyncState>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    metrics: { ...ui.metrics, flexDirection: 'row', gap: spacing.s3 },
    metricCard: { ...ui.metricCard, flex: 1 },
    metricLabel: ui.metricLabel,
    metricValue: ui.metricValue,
    zoneRow: { gap: spacing.s1, marginTop: spacing.s3 },
    zoneHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    zoneName: { fontSize: 14, fontWeight: '600', color: colors.text },
    zoneValue: { fontSize: 14, color: colors.muted },
    track: {
      height: 8,
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    trackFill: { height: '100%', backgroundColor: colors.green600 },
    emptyText: { color: colors.muted, fontSize: 14, marginTop: spacing.s2 },
    movementRow: {
      paddingVertical: spacing.s2,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 2,
    },
    movementPrimary: { fontSize: 14, fontWeight: '700', color: colors.text },
    movementMeta: { fontSize: 13, color: colors.muted },
  });
