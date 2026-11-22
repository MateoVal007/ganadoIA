import { useMemo, useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { AsyncState } from '../../components/ui/AsyncState';
import {
  previewReport,
  downloadReport,
  resetReportFolder,
  saveGeneratedFile,
  type ReportSection,
} from '../../utils/report-pdf';
import { Alert } from '../../components/ui/AppAlert';
import { getFormError } from '../../models/api-error.model';
import { text, formatDate, money } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import * as XLSX from 'xlsx';

const localDate = (value = new Date()) => {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};
type VisualDatum = { label: string; value: number };
const groupRows = (rows: Array<Record<string, unknown>>, field: string): VisualDatum[] => {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const label = text(row[field], 'Sin especificar');
    totals.set(label, (totals.get(label) ?? 0) + 1);
  });
  return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

export function ReportsScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';
  const ranch = text(data?.context?.ranchName, 'Rancho');
  const [endDate, setEndDate] = useState(localDate());
  const [startDate, setStartDate] = useState(() => {
    const start = new Date();
    start.setMonth(start.getMonth() - 5, 1);
    return localDate(start);
  });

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
  const preview = async (title: string, reportSections: ReportSection[]) => {
    try {
      await previewReport(title, ranch, reportSections);
    } catch (caught) {
      Alert.alert('No se pudo abrir el reporte', getFormError(caught));
    }
  };

  const sections: ReportSection[] = useMemo(() => {
    if (!data) return [];
    const inRange = (value: unknown) => {
      const time = new Date(String(value ?? '')).getTime();
      return !Number.isNaN(time) && time >= new Date(`${startDate}T00:00:00`).getTime() && time <= new Date(`${endDate}T23:59:59.999`).getTime();
    };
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
        rows: data.movements.filter((m) => inRange(m.movementDate)).map((m) => [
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
        rows: data.weights.filter((w) => inRange(w.weighingDate)).map((w) => [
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
        rows: data.vaccinations.filter((v) => inRange(v.applicationDate)).map((v) => [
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
        rows: data.treatments.filter((t) => inRange(t.startDate)).map((t) => [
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
        rows: data.finances.filter((f) => inRange(f.transactionDate)).map((f) => [
          formatDate(f.transactionDate),
          text(f.type),
          text(f.category),
          money(f.amount, text(f.currency, 'BOB')),
          text(f.description),
        ]),
      },
    ];
  }, [data, endDate, startDate]);

  const downloadExcel = async () => {
    try {
      const book = XLSX.utils.book_new();
      sections.forEach((section) =>
        XLSX.utils.book_append_sheet(
          book,
          XLSX.utils.aoa_to_sheet([section.headers, ...section.rows]),
          section.title.slice(0, 31),
        ),
      );
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
        ['Módulo', 'Gráfico', 'Categoría', 'Valor'],
        ...visualReports.flatMap((visual) => visual.data.map((item) => [visual.module, visual.title, item.label, item.value])),
      ]), 'Distribuciones');
      const base64 = XLSX.write(book, { type: 'base64', bookType: 'xlsx' }) as string;
      await saveGeneratedFile(
        `reporte-${startDate}-${endDate}`,
        'xlsx',
        base64,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    } catch (caught) {
      Alert.alert('No se pudo guardar', getFormError(caught));
    }
  };
  const financeInRange = (value: unknown) => {
    const time = new Date(String(value ?? '')).getTime();
    return !Number.isNaN(time) && time >= new Date(`${startDate}T00:00:00`).getTime() && time <= new Date(`${endDate}T23:59:59.999`).getTime();
  };
  const income = data?.finances.filter((row) => row.type === 'INCOME' && financeInRange(row.transactionDate)).reduce((sum, row) => sum + Number(row.amount ?? 0), 0) ?? 0;
  const expenses = data?.finances.filter((row) => row.type === 'EXPENSE' && financeInRange(row.transactionDate)).reduce((sum, row) => sum + Number(row.amount ?? 0), 0) ?? 0;
  const visualReports: Array<{ module: string; title: string; kind?: 'bar' | 'donut'; data: VisualDatum[]; currency?: boolean }> = data ? [
    { module: 'Ganado', title: 'Ganado por sexo', kind: 'donut', data: [{ label: 'Hembras', value: data.animals.filter((row) => row.sex === 'FEMALE').length }, { label: 'Machos', value: data.animals.filter((row) => row.sex === 'MALE').length }] },
    { module: 'Ganado', title: 'Ganado por raza', kind: 'donut', data: groupRows(data.animals, 'breed') },
    { module: 'Zonas', title: 'Animales por zona', data: groupRows(data.animals, 'zone') },
    { module: 'Movimientos', title: 'Movimientos por motivo', kind: 'donut', data: groupRows(data.movements.filter((row) => financeInRange(row.movementDate)), 'reason') },
    { module: 'Pesajes', title: 'Pesajes por rango (kg)', data: [
      { label: 'Menos de 200', value: data.weights.filter((row) => financeInRange(row.weighingDate) && Number(row.weight ?? 0) < 200).length },
      { label: '200 a 399', value: data.weights.filter((row) => financeInRange(row.weighingDate) && Number(row.weight ?? 0) >= 200 && Number(row.weight ?? 0) < 400).length },
      { label: '400 a 599', value: data.weights.filter((row) => financeInRange(row.weighingDate) && Number(row.weight ?? 0) >= 400 && Number(row.weight ?? 0) < 600).length },
      { label: '600 o más', value: data.weights.filter((row) => financeInRange(row.weighingDate) && Number(row.weight ?? 0) >= 600).length },
    ] },
    { module: 'Vacunaciones', title: 'Vacunas más aplicadas', kind: 'donut', data: groupRows(data.vaccinations.filter((row) => financeInRange(row.applicationDate)), 'vaccine') },
    { module: 'Tratamientos', title: 'Tratamientos por estado', data: groupRows(data.treatments.filter((row) => financeInRange(row.startDate)), 'status') },
    { module: 'Tratamientos', title: 'Tratamientos más aplicados', kind: 'donut', data: groupRows(data.treatments.filter((row) => financeInRange(row.startDate)), 'name') },
    { module: 'Alimentación', title: 'Planes por estado', data: groupRows(data.feedingPlans.filter((row) => !row.startDate || financeInRange(row.startDate)), 'status') },
    { module: 'Inventario', title: 'Cantidad disponible por producto', data: data.inventory.map((row) => ({ label: text(row.name, text(row.code)), value: Number(row.quantity ?? 0) })).sort((a, b) => b.value - a.value) },
    { module: 'Finanzas', title: 'Ingresos y gastos', currency: true, data: [{ label: 'Ingresos', value: income }, { label: 'Gastos', value: expenses }] },
  ] : [];
  const summarySections: ReportSection[] = visualReports.map((visual) => ({
    title: visual.title,
    headers: ['Categoría', 'Valor'],
    rows: visual.data.map((item) => [item.label, visual.currency ? money(item.value) : String(item.value)]),
    chart: true,
    chartKind: visual.kind,
    module: visual.module,
  }));
  const generalSections = sections.flatMap((section) => {
    const moduleName = section.title === 'Zonas y corrales' ? 'Zonas' : section.title;
    return [section, ...summarySections.filter((chart) => chart.module === moduleName)];
  });
  const sectionsForModule = (section: ReportSection) => {
    const moduleName = section.title === 'Zonas y corrales' ? 'Zonas' : section.title;
    return [section, ...summarySections.filter((chart) => chart.module === moduleName)];
  };

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={styles.filters}>
            <Text style={styles.sectionTitle}>Periodo del reporte</Text>
            <TextField label="Fecha inicial (AAAA-MM-DD)" value={startDate} onChangeText={setStartDate} maxDate={endDate} />
            <TextField label="Fecha final (AAAA-MM-DD)" value={endDate} onChangeText={setEndDate} minDate={startDate} maxDate={localDate()} />
          </Card>
          {visualReports.map((visual) => {
            const visible = visual.data.filter((item) => item.value > 0).slice(0, 8);
            const maximum = Math.max(1, ...visible.map((item) => item.value));
            return <Card key={visual.title} style={styles.chartCard}>
              <Text style={styles.sectionTitle}>{visual.title}</Text>
              {visible.length ? visible.map((item) => <View key={item.label} style={styles.barRow}>
                <Text style={styles.barLabel} numberOfLines={1}>{item.label}</Text>
                <View style={styles.barTrack}><View style={[styles.barFill, { width: `${(item.value / maximum) * 100}%` }]} /></View>
                <Text style={styles.barValue}>{visual.currency ? money(item.value) : item.value}</Text>
              </View>) : <Text style={styles.sectionCount}>Sin datos para el periodo seleccionado.</Text>}
            </Card>;
          })}
          <Text style={[typography.body, { color: colors.muted }]}>
            Genera un informe por módulo o reúne toda la información del rancho.
          </Text>
          <View style={styles.actionsRow}>
            <Button
              label="Vista previa general"
              variant="secondary"
              onPress={() => void preview('Reporte general del rancho', generalSections)}
            />
            <Button
              label="Descargar PDF general"
              onPress={() => download('Reporte general del rancho', generalSections)}
            />
            <Button label="Descargar Excel" variant="secondary" onPress={() => void downloadExcel()} />
          </View>

          {sections.map((section) => (
            <Card key={section.title} style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.rows.length} registro(s) disponibles</Text>
              <View style={styles.actionsRow}>
                <Button
                  label="Vista previa"
                  variant="secondary"
                  onPress={() =>
                    preview(
                      `Reporte de ${section.title}`,
                      sectionsForModule(section),
                    )
                  }
                />
                <Button
                  label="Descargar PDF"
                  variant="secondary"
                  onPress={() =>
                    download(`Reporte de ${section.title}`, sectionsForModule(section))
                  }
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
    filters: { gap: spacing.s3 },
    chartCard: { gap: spacing.s3 },
    barRow: { gap: spacing.s1 },
    barLabel: { color: colors.text, fontSize: 13, fontWeight: '600' },
    barTrack: {
      height: 12,
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 99, backgroundColor: colors.green600 },
    barValue: { color: colors.muted, fontSize: 12 },
  });
