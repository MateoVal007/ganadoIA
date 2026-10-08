import { useMemo } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AsyncState } from '../../components/ui/AsyncState';
import {
  previewReport,
  downloadReport,
  resetReportFolder,
  type ReportSection,
} from '../../utils/report-pdf';
import { Alert } from '../../components/ui/AppAlert';
import { getFormError } from '../../services/api/client';
import { text, formatDate, money } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function ReportsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';
  const ranch = text(data?.context?.ranchName, 'Rancho');

  const download = async (title: string, sections: ReportSection[]) => {
    try {
      if ((await downloadReport(title, ranch, sections)) !== 'saved') return;
      Alert.alert('PDF guardado', 'El reporte quedó en la carpeta que elegiste.', [
        { text: 'Listo' },
        {
          text: 'Cambiar carpeta',
          style: 'cancel',
          onPress: () => {
            void resetReportFolder();
            Alert.alert('Carpeta restablecida', 'La próxima descarga te preguntará dónde guardar.');
          },
        },
      ]);
    } catch (caught) {
      Alert.alert('No se pudo guardar', getFormError(caught));
    }
  };

  const sections: ReportSection[] = useMemo(() => {
    if (!data) return [];
    return [
      {
        title: 'Ganado',
        headers: ['Código', 'Caravana', 'Sexo', 'Raza', 'Peso', 'Zona', 'Estado'],
        rows: data.animals.map((a) => [
          text(a.code),
          text(a.earTag),
          a.sex === 'MALE' ? 'Macho' : 'Hembra',
          text(a.breed),
          `${text(a.weight)} kg`,
          text(a.zone),
          text(a.healthStatus),
        ]),
      },
      {
        title: 'Zonas y corrales',
        headers: ['Zona', 'Tipo', 'Capacidad', 'Ocupación'],
        rows: data.zones.map((z) => [
          text(z.name),
          text(z.zoneType),
          text(z.capacity),
          text(z.occupancy),
        ]),
      },
      {
        title: 'Movimientos',
        headers: ['Animal', 'Origen', 'Destino', 'Fecha', 'Motivo'],
        rows: data.movements.map((m) => [
          text(m.code),
          text(m.origin),
          text(m.destination),
          formatDate(m.movementDate),
          text(m.reason),
        ]),
      },
      {
        title: 'Pesajes',
        headers: ['Animal', 'Fecha', 'Peso', 'Método', 'Responsable'],
        rows: data.weights.map((w) => [
          text(w.code),
          formatDate(w.weighingDate),
          `${text(w.weight)} kg`,
          text(w.method),
          text(w.responsible),
        ]),
      },
      {
        title: 'Vacunaciones',
        headers: ['Animal', 'Vacuna', 'Aplicación', 'Dosis', 'Próxima dosis'],
        rows: data.vaccinations.map((v) => [
          text(v.code),
          text(v.vaccine),
          formatDate(v.applicationDate),
          `${text(v.dose)} ${text(v.doseUnit, 'mL')}`,
          formatDate(v.nextDoseDate),
        ]),
      },
      {
        title: 'Tratamientos',
        headers: ['Animal', 'Tratamiento', 'Inicio', 'Fin previsto', 'Estado'],
        rows: data.treatments.map((t) => [
          text(t.code),
          text(t.name),
          formatDate(t.startDate),
          formatDate(t.expectedEndDate),
          text(t.status),
        ]),
      },
      {
        title: 'Alimentación',
        headers: ['Plan', 'Objetivo', 'Inicio', 'Fin', 'Estado'],
        rows: data.feedingPlans.map((p) => [
          text(p.name),
          text(p.objective),
          formatDate(p.startDate),
          formatDate(p.endDate),
          text(p.status),
        ]),
      },
      {
        title: 'Inventario',
        headers: ['Código', 'Producto', 'Categoría', 'Cantidad', 'Mínimo', 'Costo'],
        rows: data.inventory.map((i) => [
          text(i.code),
          text(i.name),
          text(i.category),
          `${text(i.quantity)} ${text(i.unit, '')}`,
          text(i.minimumStock),
          money(i.unitCost),
        ]),
      },
      {
        title: 'Finanzas',
        headers: ['Fecha', 'Tipo', 'Categoría', 'Monto', 'Descripción'],
        rows: data.finances.map((f) => [
          formatDate(f.transactionDate),
          text(f.type),
          text(f.category),
          money(f.amount, text(f.currency, 'BOB')),
          text(f.description),
        ]),
      },
    ];
  }, [data]);

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[typography.body, { color: colors.muted }]}>
            Genera un informe por módulo o reúne toda la información del rancho.
          </Text>
          <View style={styles.actionsRow}>
            <Button
              label="Vista previa general"
              variant="secondary"
              onPress={() => previewReport('Reporte general del rancho', ranch, sections)}
            />
            <Button
              label="Descargar PDF general"
              onPress={() => download('Reporte general del rancho', sections)}
            />
          </View>

          {sections.map((section) => (
            <Card key={section.title} style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.rows.length} registro(s) disponibles</Text>
              <View style={styles.actionsRow}>
                <Button
                  label="Vista previa"
                  variant="secondary"
                  onPress={() => previewReport(`Reporte de ${section.title}`, ranch, [section])}
                />
                <Button
                  label="Descargar PDF"
                  variant="secondary"
                  onPress={() => download(`Reporte de ${section.title}`, [section])}
                />
              </View>
            </Card>
          ))}
        </ScrollView>
      </AsyncState>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    actionsRow: { flexDirection: 'row', gap: spacing.s2, flexWrap: 'wrap' },
    sectionCard: { gap: spacing.s2 },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    sectionCount: { fontSize: 12, color: colors.muted },
  });
