import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { weightsApi } from '../../services/owner/weights.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

type FormState = { weight: string; date: string; method: string };
const emptyForm: FormState = { weight: '', date: '', method: '' };

export function WeightsScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const canWrite = user?.role === 'VETERINARIAN';
  const ranchId = data ? num(data.context?.ranchId) : 0;
  const average = data?.weights.length
    ? data.weights.reduce((sum, w) => sum + num(w.weight), 0) / data.weights.length
    : 0;

  const openEdit = (weight: Record<string, unknown>) => {
    setEditingId(num(weight.id));
    setForm({
      weight: text(weight.weight, ''),
      date: String(weight.weighingDate ?? '').slice(0, 16).replace('T', ' '),
      method: text(weight.method, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token || !editingId) return;
    if (!form.weight || !form.date) {
      setNotice({ kind: 'error', message: 'Completa el peso y la fecha.' });
      return;
    }
    const parsedDate = new Date(form.date.replace(' ', 'T'));
    if (Number.isNaN(parsedDate.getTime())) {
      setNotice({ kind: 'error', message: 'Fecha inválida. Usa AAAA-MM-DD HH:mm.' });
      return;
    }
    if (parsedDate.getTime() > Date.now()) {
      setNotice({ kind: 'error', message: 'La fecha del pesaje no puede estar en el futuro.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await weightsApi.update(token, editingId, {
        ranchId,
        weight: Number(form.weight),
        date: parsedDate.toISOString(),
        method: form.method.trim() || undefined,
      });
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
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>PESAJES</Text>
                <Text style={styles.metricValue}>{data.weights.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>PESO PROMEDIO</Text>
                <Text style={styles.metricValue}>{average.toFixed(1)} kg</Text>
              </Card>
            </View>

            {data.weights.length ? (
              data.weights.map((w) => (
                <Card key={text(w.id)} style={styles.weightCard}>
                  <View style={styles.weightHeader}>
                    <Text style={styles.weightCode}>{text(w.code)}</Text>
                    <Text style={styles.weightValue}>{text(w.weight)} kg</Text>
                  </View>
                  <Text style={styles.weightMeta}>{formatDate(w.weighingDate)}</Text>
                  <Text style={styles.weightMeta}>
                    {text(w.method, 'Sin método')} · {text(w.responsible, 'Sin responsable')}
                  </Text>
                  {canWrite && num(w.createdBy) === user?.id && (
                    <Button
                      label="Editar pesaje"
                      variant="secondary"
                      onPress={() => openEdit(w)}
                    />
                  )}
                </Card>
              ))
            ) : (
              <Text style={styles.emptyText}>No hay pesajes registrados.</Text>
            )}
          </ScrollView>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>Editar pesaje</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Peso (kg)"
            value={form.weight}
            onChangeText={(v) => setForm((f) => ({ ...f, weight: v }))}
            keyboardType="numeric"
          />
          <TextField
            label="Fecha y hora (AAAA-MM-DD HH:mm)"
            value={form.date}
            onChangeText={(v) => setForm((f) => ({ ...f, date: v }))}
            placeholder="2026-09-19 09:00"
          />
          <TextField
            label="Método"
            value={form.method}
            onChangeText={(v) => setForm((f) => ({ ...f, method: v }))}
          />
          <Button
            label={saving ? 'Guardando…' : 'Guardar pesaje'}
            onPress={submit}
            disabled={saving}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3, paddingBottom: 40 },
  metrics: { flexDirection: 'row', gap: spacing.s3 },
  metricCard: { flex: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  metricValue: { fontSize: 22, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  weightCard: { gap: spacing.s1 },
  weightHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weightCode: { fontSize: 15, fontWeight: '700', color: colors.text },
  weightValue: { fontSize: 15, fontWeight: '700', color: colors.green700 },
  weightMeta: { fontSize: 13, color: colors.muted },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  modalPage: { flex: 1, backgroundColor: colors.background },
  modalContent: { padding: spacing.s5, gap: spacing.s4 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
