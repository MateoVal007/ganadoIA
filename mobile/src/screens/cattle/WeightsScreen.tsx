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
import { SelectField } from '../../components/ui/SelectField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type FormState = { weight: string; date: string; method: string };
const emptyForm: FormState = { weight: '', date: '', method: '' };
const localDateTime = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16).replace('T', ' ');
};

export function WeightsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canWrite = user?.role === 'VETERINARIAN';
  const ranchId = data ? num(data.context?.ranchId) : 0;
  const average = data?.weights.length
    ? data.weights.reduce((sum, w) => sum + num(w.weight), 0) / data.weights.length
    : 0;

  const openEdit = (weight: Record<string, unknown>) => {
    setEditingId(num(weight.id));
    setForm({
      weight: text(weight.weight, ''),
      date: localDateTime(),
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
    const numericWeight = Number(form.weight);
    if (!Number.isFinite(numericWeight) || numericWeight <= 0 || numericWeight > 2000) {
      setNotice({ kind: 'error', message: 'El peso debe ser mayor a 0 y no superar 2.000 kg.' });
      return;
    }
    const parsedDate = new Date(form.date.replace(' ', 'T'));
    if (Number.isNaN(parsedDate.getTime())) {
      setNotice({ kind: 'error', message: 'Fecha inválida. Usa AAAA-MM-DD HH:mm.' });
      return;
    }
    if (parsedDate.getTime() > Date.now() + 5 * 60 * 1000) {
      setNotice({ kind: 'error', message: 'La fecha del pesaje no puede estar en el futuro.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await weightsApi.update(token, editingId, {
        ranchId,
        weight: numericWeight,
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
  const normalizedQuery = query.trim().toLocaleLowerCase('es');
  const visibleWeights = (data?.weights ?? []).filter((weight) =>
    `${text(weight.code)} ${text(weight.earTag)}`.toLocaleLowerCase('es').includes(normalizedQuery),
  );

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

            <Text style={typography.h2}>Historial de pesajes</Text>
            <TextField
              label="Buscar vaca"
              value={query}
              onChangeText={setQuery}
              placeholder="Código o caravana"
            />
            {visibleWeights.length ? (
              visibleWeights.map((w) => (
                <Card key={text(w.id)} style={styles.weightCard}>
                  <View style={styles.weightHeader}>
                    <Text style={styles.weightCode}>{text(w.code)}</Text>
                    <Text style={styles.weightValue}>{text(w.weight)} kg</Text>
                  </View>
                  <Text style={styles.weightMeta}>{formatDate(w.weighingDate)}</Text>
                  <Text style={styles.weightMeta}>
                    {text(w.method, 'Sin método')} · {text(w.responsible, 'Sin responsable')}
                  </Text>
                  {canWrite && (
                    <Button label="Editar pesaje" variant="secondary" onPress={() => openEdit(w)} />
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
          <SelectField
            label="Método de pesaje"
            value={form.method}
            placeholder="Selecciona el método"
            options={[
              { value: 'Báscula ganadera', label: 'Báscula ganadera' },
              { value: 'Cinta bovinométrica', label: 'Cinta bovinométrica' },
              { value: 'Estimación visual', label: 'Estimación visual' },
              { value: 'Otro', label: 'Otro' },
            ]}
            onChange={(v) => setForm((f) => ({ ...f, method: v }))}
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

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    metrics: { ...ui.metrics, flexDirection: 'row', gap: spacing.s3 },
    metricCard: { ...ui.metricCard, flex: 1 },
    metricLabel: ui.metricLabel,
    metricValue: ui.metricValue,
    weightCard: { gap: spacing.s1 },
    weightHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    weightCode: { fontSize: 15, fontWeight: '700', color: colors.text },
    weightValue: { fontSize: 15, fontWeight: '700', color: colors.green700 },
    weightMeta: { fontSize: 13, color: colors.muted },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
    modalPage: ui.modalPage,
    modalContent: ui.modalContent,
    modalHeader: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
  });
