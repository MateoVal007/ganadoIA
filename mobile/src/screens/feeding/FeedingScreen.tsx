import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import {
  feedingApi,
  type FeedingObjective,
  type FeedingPlanInput,
} from '../../services/owner/feeding.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const objectives: Array<{ value: FeedingObjective; label: string }> = [
  { value: 'MAINTENANCE', label: 'Mantenimiento' },
  { value: 'GROWTH', label: 'Crecimiento' },
  { value: 'FATTENING', label: 'Engorde' },
  { value: 'REPRODUCTION', label: 'Reproducción' },
  { value: 'MILK', label: 'Leche' },
  { value: 'RECOVERY', label: 'Recuperación' },
  { value: 'OTHER', label: 'Otro' },
];

type FormState = {
  name: string;
  objective: FeedingObjective;
  startDate: string;
  endDate: string;
  description: string;
};
const emptyForm: FormState = {
  name: '',
  objective: 'MAINTENANCE',
  startDate: '',
  endDate: '',
  description: '',
};

export function FeedingScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const canWrite = user?.role === 'FIELD_COLLABORATOR';
  const ranchId = data ? num(data.context?.ranchId) : 0;

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (plan: Record<string, unknown>) => {
    setEditingId(num(plan.id));
    setForm({
      name: text(plan.name, ''),
      objective: (plan.objective as FeedingObjective) ?? 'MAINTENANCE',
      startDate: String(plan.startDate ?? '').slice(0, 10),
      endDate: String(plan.endDate ?? '').slice(0, 10),
      description: text(plan.description, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token) return;
    if (!form.name.trim()) {
      setNotice({ kind: 'error', message: 'El nombre del plan es obligatorio.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const input: FeedingPlanInput = {
      ranchId,
      name: form.name.trim(),
      objective: form.objective,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      description: form.description.trim() || undefined,
    };
    try {
      if (editingId) {
        await feedingApi.update(token, editingId, input);
      } else {
        await feedingApi.create(token, input);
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
            {data.feedingPlans.length ? (
              data.feedingPlans.map((plan) => (
                <Card key={text(plan.id)} style={styles.planCard}>
                  <View style={styles.planHeader}>
                    <Text style={styles.planName}>{text(plan.name)}</Text>
                    <Badge>{text(plan.status, 'ACTIVE')}</Badge>
                  </View>
                  <Text style={styles.planMeta}>
                    {objectives.find((o) => o.value === plan.objective)?.label ??
                      text(plan.objective)}
                  </Text>
                  <Text style={styles.planMeta}>
                    {formatDate(plan.startDate)} — {formatDate(plan.endDate)}
                  </Text>
                  {text(plan.description, '') !== '' && (
                    <Text style={styles.planMeta}>{text(plan.description)}</Text>
                  )}
                  {canWrite && num(plan.createdBy) === user?.id && (
                    <Button
                      label="Editar plan"
                      variant="secondary"
                      onPress={() => openEdit(plan)}
                    />
                  )}
                </Card>
              ))
            ) : (
              <Text style={styles.emptyText}>No hay planes de alimentación registrados.</Text>
            )}
          </ScrollView>
        )}

        {canWrite && (
          <View style={styles.fabWrap}>
            <Button label="Registrar plan de alimentación" onPress={openCreate} />
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>
              {editingId ? 'Editar plan' : 'Registrar plan de alimentación'}
            </Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Nombre del plan"
            value={form.name}
            onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
            maxLength={150}
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Objetivo</Text>
            <View style={styles.chipRow}>
              {objectives.map((item) => (
                <Pressable
                  key={item.value}
                  onPress={() => setForm((f) => ({ ...f, objective: item.value }))}
                  style={[styles.chip, form.objective === item.value && styles.chipActive]}
                >
                  <Text
                    style={form.objective === item.value ? styles.chipTextActive : styles.chipText}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextField
            label="Fecha inicial (AAAA-MM-DD, opcional)"
            value={form.startDate}
            onChangeText={(v) => setForm((f) => ({ ...f, startDate: v }))}
            placeholder="2026-09-20"
          />
          <TextField
            label="Fecha final (AAAA-MM-DD, opcional)"
            value={form.endDate}
            onChangeText={(v) => setForm((f) => ({ ...f, endDate: v }))}
            placeholder="2026-10-20"
          />
          <TextField
            label="Descripción"
            value={form.description}
            onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
            multiline
          />
          <Button label={saving ? 'Guardando…' : 'Guardar plan'} onPress={submit} disabled={saving} />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3, paddingBottom: 100 },
  planCard: { gap: spacing.s2 },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.s2 },
  planName: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1 },
  planMeta: { fontSize: 13, color: colors.muted },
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