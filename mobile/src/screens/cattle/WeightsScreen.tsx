import { useWeightHistory } from '../../controllers/useWeightHistory';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { SelectField } from '../../components/ui/SelectField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, formatDate } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function WeightsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, status, error, reload, query, setQuery, visibleWeights, average, canWrite, openEdit, modalOpen, setModalOpen, notice, form, setForm, saving, submit } = useWeightHistory();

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
