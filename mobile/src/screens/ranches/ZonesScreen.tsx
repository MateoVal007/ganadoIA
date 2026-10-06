import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { zonesApi, type ZoneInput, type ZoneType } from '../../services/owner/zones.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const zoneTypes: Array<{ value: ZoneType; label: string }> = [
  { value: 'GRAZING', label: 'Pastoreo' },
  { value: 'CORRAL', label: 'Corral' },
  { value: 'FEEDING', label: 'Alimentación' },
  { value: 'WATER', label: 'Agua' },
  { value: 'VETERINARY', label: 'Veterinaria' },
  { value: 'ISOLATION', label: 'Aislamiento' },
  { value: 'OTHER', label: 'Otra' },
];

type FormState = { name: string; zoneType: ZoneType; capacity: string; description: string };
const emptyForm: FormState = { name: '', zoneType: 'GRAZING', capacity: '', description: '' };

export function ZonesScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const canManage = !!user && ['RANCH_OWNER', 'CO_OWNER'].includes(user.role);
  const ranchId = data ? num(data.context?.ranchId) : 0;

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (zone: Record<string, unknown>) => {
    setEditingId(num(zone.id));
    setForm({
      name: text(zone.name, ''),
      zoneType: (zone.zoneType as ZoneType) ?? 'OTHER',
      capacity: text(zone.capacity, ''),
      description: text(zone.description, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token) return;
    if (!form.name.trim()) {
      setNotice({ kind: 'error', message: 'El nombre de la zona es obligatorio.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const input: ZoneInput = {
      name: form.name.trim(),
      zoneType: form.zoneType,
      capacity: form.capacity ? Number(form.capacity) : undefined,
      description: form.description.trim() || undefined,
    };
    try {
      if (editingId) {
        await zonesApi.update(token, editingId, ranchId, input);
      } else {
        // El backend registra la zona en el primer rancho del propietario, no necesariamente
        // en el rancho seleccionado en pantalla (limitación conocida del backend actual).
        await zonesApi.create(token, input);
      }
      setModalOpen(false);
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
            <View style={styles.metrics}>
              <MetricTile label="ZONAS ACTIVAS" value={String(data.zones.length)} />
              <MetricTile
                label="CAPACIDAD TOTAL"
                value={String(data.zones.reduce((sum, z) => sum + num(z.capacity), 0))}
              />
              <MetricTile
                label="ANIMALES ASIGNADOS"
                value={String(data.zones.reduce((sum, z) => sum + num(z.occupancy), 0))}
              />
            </View>

            {data.zones.length ? (
              data.zones.map((zone) => {
                const capacity = num(zone.capacity);
                const occupancy = num(zone.occupancy);
                const label =
                  zoneTypes.find((item) => item.value === zone.zoneType)?.label ?? 'Otra';
                const ratio = capacity > 0 ? Math.min(1, occupancy / capacity) : 0;
                return (
                  <Card key={text(zone.id)} style={styles.zoneCard}>
                    <View style={styles.zoneHeader}>
                      <View>
                        <Text style={styles.zoneName}>{text(zone.name)}</Text>
                        <Text style={styles.zoneMeta}>{label}</Text>
                      </View>
                      <Text style={styles.zoneOccupancy}>
                        {occupancy}/{capacity || 'Sin límite'}
                      </Text>
                    </View>
                    {capacity > 0 && (
                      <View style={styles.track}>
                        <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
                      </View>
                    )}
                    {text(zone.description, '') !== '' && (
                      <Text style={styles.zoneMeta}>{text(zone.description)}</Text>
                    )}
                    {canManage && (
                      <Button
                        label="Editar zona"
                        variant="secondary"
                        onPress={() => openEdit(zone)}
                      />
                    )}
                  </Card>
                );
              })
            ) : (
              <Text style={styles.emptyText}>Registra la primera zona o corral del rancho.</Text>
            )}
          </ScrollView>
        )}

        {canManage && (
          <View style={styles.fabWrap}>
            <Button label="Registrar zona o corral" onPress={openCreate} />
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>
              {editingId ? 'Editar zona' : 'Registrar zona o corral'}
            </Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Nombre"
            value={form.name}
            onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
            placeholder="Ej. Potrero Norte"
            maxLength={150}
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Tipo</Text>
            <View style={styles.chipRow}>
              {zoneTypes.map((item) => (
                <Pressable
                  key={item.value}
                  onPress={() => setForm((f) => ({ ...f, zoneType: item.value }))}
                  style={[styles.chip, form.zoneType === item.value && styles.chipActive]}
                >
                  <Text
                    style={form.zoneType === item.value ? styles.chipTextActive : styles.chipText}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextField
            label="Capacidad de animales"
            value={form.capacity}
            onChangeText={(v) => setForm((f) => ({ ...f, capacity: v }))}
            keyboardType="numeric"
            placeholder="Ej. 80"
          />
          <TextField
            label="Descripción"
            value={form.description}
            onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
            placeholder="Características o uso de esta zona"
            multiline
            maxLength={1000}
          />
          <Button label={saving ? 'Guardando…' : 'Guardar zona'} onPress={submit} disabled={saving} />
        </ScrollView>
      </Modal>
    </View>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3, paddingBottom: 100 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3, marginBottom: spacing.s2 },
  metricCard: { flexBasis: '31%', flexGrow: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  metricValue: { fontSize: 22, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  zoneCard: { gap: spacing.s2 },
  zoneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  zoneName: { fontSize: 16, fontWeight: '700', color: colors.text },
  zoneMeta: { fontSize: 13, color: colors.muted },
  zoneOccupancy: { fontSize: 15, fontWeight: '700', color: colors.text },
  track: { height: 8, borderRadius: 99, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  trackFill: { height: '100%', backgroundColor: colors.green600 },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  fabWrap: { position: 'absolute', bottom: spacing.s4, left: spacing.s4, right: spacing.s4 },
  modalPage: { flex: 1, backgroundColor: colors.background },
  modalContent: { padding: spacing.s5, gap: spacing.s4 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.s3,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
  chipText: { color: colors.text, fontWeight: '600' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
});
