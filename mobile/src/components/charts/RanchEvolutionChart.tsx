import { Fragment, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polyline,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { OwnerData } from '../../models/owner.model';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Series = { id: string; label: string; color: string; values: number[] };
type Month = { key: string; label: string; long: string };

// Nombres fijos en español: el motor de JavaScript del teléfono no siempre trae todos los idiomas.
const SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const num = (value: unknown) => Number(value ?? 0) || 0;
const monthKey = (value: unknown) => {
  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime())
    ? ''
    : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
};
const niceCeiling = (value: number) => {
  if (value <= 0) return 1;
  const exponent = 10 ** Math.floor(Math.log10(value));
  const fraction = value / exponent;
  const step =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return step * exponent;
};
/** Separa los miles con puntos (1234567 -> 1.234.567) sin expresiones regulares costosas. */
const withThousands = (digits: string) => {
  const parts: string[] = [];
  for (let end = digits.length; end > 0; end -= 3)
    parts.unshift(digits.slice(Math.max(0, end - 3), end));
  return parts.join('.');
};
const withoutTrailingZeros = (digits: string) => {
  let end = digits.length;
  while (end > 0 && digits[end - 1] === '0') end -= 1;
  return digits.slice(0, end);
};
const grouped = (value: number, decimals = 0) => {
  const fixed = Math.abs(value).toFixed(decimals);
  const [whole, fraction] = fixed.split('.');
  const withDots = withThousands(whole ?? '0');
  const trimmed = fraction === undefined ? undefined : withoutTrailingZeros(fraction);
  return `${value < 0 ? '-' : ''}${withDots}${trimmed ? `,${trimmed}` : ''}`;
};
const compact = (value: number) =>
  value >= 1_000_000
    ? `${grouped(value / 1_000_000, 1)} M`
    : value >= 1_000
      ? `${grouped(value / 1_000, 1)} mil`
      : grouped(value, 1);
const recordDate = (value: unknown) => {
  const parsed = new Date(String(value ?? ''));
  if (Number.isNaN(parsed.getTime())) return 'Fecha no disponible';
  return `${parsed.getDate()} ${SHORT[parsed.getMonth()] ?? ''} ${parsed.getFullYear()}`;
};

const FINANCE = new Set(['income', 'expenses']);

/** Mismo gráfico "Evolución del rancho" del panel web, adaptado al ancho del teléfono. */
export function RanchEvolutionChart({ data, role }: { data: OwnerData; role: string }) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const customRange = Boolean(startDate && endDate);
  const inRange = (value: unknown) => {
    if (!customRange) return true;
    const time = new Date(String(value ?? '')).getTime();
    return (
      !Number.isNaN(time) &&
      time >= new Date(`${startDate}T00:00:00`).getTime() &&
      time <= new Date(`${endDate}T23:59:59.999`).getTime()
    );
  };
  const months = useMemo<Month[]>(() => {
    const dates = customRange
      ? (() => {
          const cursor = new Date(`${startDate}T12:00:00`);
          const limit = new Date(`${endDate}T12:00:00`);
          cursor.setDate(1);
          limit.setDate(1);
          const result: Date[] = [];
          while (cursor <= limit && result.length < 36) {
            result.push(new Date(cursor));
            cursor.setMonth(cursor.getMonth() + 1);
          }
          return result;
        })()
      : Array.from({ length: 6 }, (_, index) => {
          const month = new Date();
          month.setDate(1);
          month.setMonth(month.getMonth() - (5 - index));
          return month;
        });
    return dates.map((month) => {
      return {
        key: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`,
        label: SHORT[month.getMonth()] ?? '',
        long: `${LONG[month.getMonth()] ?? ''} de ${month.getFullYear()}`,
      };
    });
  }, [customRange, endDate, startDate]);

  const available = useMemo(() => {
    const sumByMonth = (
      rows: Array<Record<string, unknown>>,
      dateField: string,
      valueField?: string,
    ) =>
      months.map(({ key }) =>
        rows
          .filter((row) => monthKey(row[dateField]) === key)
          .reduce((sum, row) => sum + (valueField ? num(row[valueField]) : 1), 0),
      );
    const list: Series[] = [];
    if (['RANCH_OWNER', 'CO_OWNER', 'PARTNER'].includes(role))
      list.push(
        {
          id: 'income',
          label: 'Ingresos',
          color: '#188754',
          values: sumByMonth(
            data.finances.filter((item) => item.type === 'INCOME' && inRange(item.transactionDate)),
            'transactionDate',
            'amount',
          ),
        },
        {
          id: 'expenses',
          label: 'Gastos',
          color: '#d14343',
          values: sumByMonth(
            data.finances.filter(
              (item) => item.type === 'EXPENSE' && inRange(item.transactionDate),
            ),
            'transactionDate',
            'amount',
          ),
        },
      );
    if (['RANCH_OWNER', 'CO_OWNER', 'VETERINARIAN'].includes(role))
      list.push(
        {
          id: 'weights',
          label: 'Peso promedio (kg)',
          color: '#2878c8',
          values: months.map(({ key }) => {
            const values = data.weights
              .filter((item) => inRange(item.weighingDate) && monthKey(item.weighingDate) === key)
              .map((item) => num(item.weight));
            return values.length
              ? values.reduce((sum, value) => sum + value, 0) / values.length
              : 0;
          }),
        },
        {
          id: 'vaccinations',
          label: 'Vacunaciones',
          color: '#00a7a7',
          values: sumByMonth(
            data.vaccinations.filter((row) => inRange(row.applicationDate)),
            'applicationDate',
          ),
        },
        {
          id: 'treatments',
          label: 'Tratamientos',
          color: '#8b5fc7',
          values: sumByMonth(
            data.treatments.filter((row) => inRange(row.startDate)),
            'startDate',
          ),
        },
      );
    if (['RANCH_OWNER', 'CO_OWNER', 'FIELD_COLLABORATOR'].includes(role))
      list.push({
        id: 'feeding',
        label: 'Planes de alimentación',
        color: '#c57a19',
        values: sumByMonth(
          data.feedingPlans.filter((row) => inRange(row.startDate)),
          'startDate',
        ),
      });
    return list;
  }, [data, role, months]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    available
      .slice(0, ['RANCH_OWNER', 'CO_OWNER', 'PARTNER'].includes(role) ? 2 : 1)
      .map((series) => series.id),
  );
  const [showEveryRecord, setShowEveryRecord] = useState(false);
  const [animalSearch, setAnimalSearch] = useState('');
  const [selectedAnimalId, setSelectedAnimalId] = useState('');

  if (!available.length) return null;
  const selected = available.filter((series) => selectedIds.includes(series.id));
  const toggle = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.length === 1
          ? current
          : current.filter((item) => item !== id)
        : [...current, id],
    );
  const financeOnly = selected.every((series) => FINANCE.has(series.id));
  const maximum = Math.max(1, ...selected.flatMap((series) => series.values));
  const format = (series: Series, value: number) =>
    FINANCE.has(series.id)
      ? `Bs ${grouped(value, 2)}`
      : series.id === 'weights'
        ? `${grouped(value, 1)} kg`
        : grouped(value);
  const animalChoices = data.animals
    .map((animal) => ({
      id: String(animal.id ?? ''),
      label: `${String(animal.code ?? '')} · Caravana ${String(animal.earTag ?? '')}`,
    }))
    .filter((animal) => data.weights.some((weight) => String(weight.animalId ?? '') === animal.id));
  const normalizedAnimalSearch = animalSearch.trim().toLocaleLowerCase('es');
  const animalMatches = normalizedAnimalSearch
    ? animalChoices.filter((animal) =>
        animal.label.toLocaleLowerCase('es').includes(normalizedAnimalSearch),
      )
    : [];
  const selectedAnimal = animalChoices.find((animal) => animal.id === selectedAnimalId);
  const animalHistory = selectedAnimal
    ? data.weights
        .filter((weight) => String(weight.animalId ?? '') === selectedAnimal.id)
        .map((weight) => ({
          value: num(weight.weight),
          label: selectedAnimal.label,
          date: weight.weighingDate,
        }))
    : [];

  return (
    <Card>
      <View style={{ gap: 4 }}>
        <Text style={styles.title}>Evolución del rancho</Text>
        <Text style={styles.muted}>
          {financeOnly
            ? 'Compara valores mensuales en una misma escala.'
            : 'Compara la evolución relativa de indicadores con distintas unidades.'}
        </Text>
      </View>

      <View>
        <Text style={styles.selectorLabel}>Indicadores ({selected.length})</Text>
        <View style={styles.chips}>
          {available.map((series) => {
            const active = selectedIds.includes(series.id);
            return (
              <Pressable
                key={series.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                onPress={() => toggle(series.id)}
                style={({ pressed }) => [
                  styles.chip,
                  active && { borderColor: series.color, backgroundColor: colors.surfaceMuted },
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: series.color, opacity: active ? 1 : 0.35 },
                  ]}
                />
                <Text style={[styles.chipText, !active && { color: colors.muted }]}>
                  {series.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.dateFilters}>
        <TextField
          label="Desde (AAAA-MM-DD)"
          value={startDate}
          onChangeText={setStartDate}
          placeholder="Sin límite"
          maxDate={endDate || undefined}
        />
        <TextField
          label="Hasta (AAAA-MM-DD)"
          value={endDate}
          onChangeText={setEndDate}
          placeholder="Sin límite"
          minDate={startDate || undefined}
        />
        {customRange && (
          <Pressable
            onPress={() => {
              setStartDate('');
              setEndDate('');
            }}
            style={styles.resetButton}
          >
            <Text style={styles.resetText}>Restablecer periodo</Text>
          </Pressable>
        )}
      </View>
      {selectedIds.includes('weights') && (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: showEveryRecord }}
          onPress={() => setShowEveryRecord((current) => !current)}
          style={[styles.detailToggle, showEveryRecord && styles.detailToggleActive]}
        >
          <View style={[styles.check, showEveryRecord && styles.checkActive]} />
          <Text style={styles.chipText}>Mostrar cada pesaje individual</Text>
        </Pressable>
      )}

      <View style={styles.animalSearch}>
        <Text style={styles.panelTitle}>Historial de pesajes por vaca</Text>
        <Text style={styles.muted}>Busca por código o caravana para revisar su evolución.</Text>
        <TextField
          label="Vaca"
          value={animalSearch}
          onChangeText={(value) => {
            setAnimalSearch(value);
            setSelectedAnimalId('');
          }}
          placeholder="Código o caravana"
        />
        {!selectedAnimal &&
          animalMatches.slice(0, 6).map((animal) => (
            <Pressable
              key={animal.id}
              onPress={() => {
                setSelectedAnimalId(animal.id);
                setAnimalSearch(animal.label);
              }}
              style={({ pressed }) => [styles.animalOption, pressed && styles.pressed]}
            >
              <Text style={styles.animalOptionText}>{animal.label}</Text>
            </Pressable>
          ))}
        {normalizedAnimalSearch && !animalMatches.length && (
          <Text style={styles.muted}>No hay pesajes asociados a ese código o caravana.</Text>
        )}
      </View>
      {selectedAnimal && (
        <ScatterPanel
          color="#2878c8"
          title={`Historial · ${selectedAnimal.label}`}
          records={animalHistory}
        />
      )}

      <View style={styles.stats}>
        {selected.map((series) => {
          const current = series.values.at(-1) ?? 0;
          const previous = series.values.at(-2) ?? 0;
          const change = previous ? ((current - previous) / previous) * 100 : 0;
          // En gastos y tratamientos, subir no es una buena noticia.
          const upIsBad = series.id === 'expenses' || series.id === 'treatments';
          const tone =
            change === 0
              ? colors.muted
              : change > 0 !== upIsBad
                ? colors.successText
                : colors.danger;
          const peak = Math.max(1, ...series.values);
          const spark = series.values
            .map((value, index) => {
              const x = (index / Math.max(1, series.values.length - 1)) * 100;
              const y = 26 - (Math.max(0, value) / peak) * 22;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <View key={series.id} style={styles.stat}>
              <View style={styles.statLabelRow}>
                <View style={[styles.dot, { backgroundColor: series.color }]} />
                <Text style={styles.statLabel} numberOfLines={1}>
                  {series.label}
                </Text>
              </View>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                {format(series, current)}
              </Text>
              <Text style={[styles.statChange, { color: tone }]}>
                {change > 0 ? '▲' : change < 0 ? '▼' : '•'} {grouped(Math.abs(change), 1)}% frente
                al mes anterior
              </Text>
              <Svg width="100%" height={30} viewBox="0 0 100 30" preserveAspectRatio="none">
                <Polyline points={spark} fill="none" stroke={series.color} strokeWidth={2} />
              </Svg>
            </View>
          );
        })}
      </View>

      {selected.map((series) =>
        showEveryRecord && series.id === 'weights' ? (
          <ScatterPanel
            key={series.id}
            color={series.color}
            title="Peso por vaca"
            records={data.weights
              .filter((row) => inRange(row.weighingDate))
              .map((row) => ({
                value: num(row.weight),
                label: `${String(row.code ?? '')} · Caravana ${String(row.earTag ?? '')}`,
                date: row.weighingDate,
              }))}
          />
        ) : (
          <LinePanel
            key={series.id}
            series={series}
            months={months}
            maximum={financeOnly ? maximum : Math.max(1, ...series.values)}
            format={(value) => format(series, value)}
            yLabel={
              FINANCE.has(series.id)
                ? 'Monto (Bs)'
                : series.id === 'weights'
                  ? 'Peso (kg)'
                  : 'Cantidad'
            }
          />
        ),
      )}
    </Card>
  );
}

function ScatterPanel({
  color,
  records,
  title,
}: {
  color: string;
  title: string;
  records: Array<{ value: number; label: string; date: unknown }>;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [selectedRecord, setSelectedRecord] = useState<{
    value: number;
    label: string;
    date: unknown;
  } | null>(null);
  const height = 200;
  const sorted = [...records].sort(
    (left, right) => new Date(String(left.date)).getTime() - new Date(String(right.date)).getTime(),
  );
  const maximum = Math.max(1, ...sorted.map((record) => record.value));
  const points = sorted.map((record, index) => ({
    x:
      sorted.length === 1
        ? width / 2
        : 46 + (index / (sorted.length - 1)) * Math.max(1, width - 62),
    y: 178 - (record.value / maximum) * 150,
  }));
  return (
    <View style={styles.panel} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Text style={styles.panelTitle}>
        {title} · {sorted.length} punto(s)
      </Text>
      {width > 0 && (
        <Svg
          width={width}
          height={height}
          accessibilityLabel="Cada punto representa el pesaje de una vaca"
        >
          {[0, 1, 2, 3, 4].map((tick) => (
            <Fragment key={tick}>
              <Line
                x1={46}
                x2={width - 12}
                y1={18 + tick * 40}
                y2={18 + tick * 40}
                stroke={colors.border}
              />
              <SvgText x={40} y={22 + tick * 40} fontSize={8} fill={colors.muted} textAnchor="end">
                {grouped(maximum * (1 - tick / 4), 0)}
              </SvgText>
            </Fragment>
          ))}
          {points.length > 1 && (
            <Polyline
              points={points.map((point) => `${point.x},${point.y}`).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.75}
            />
          )}
          {sorted.map((record, index) => (
            <Circle
              key={`${record.label}-${index}`}
              cx={points[index]?.x}
              cy={points[index]?.y}
              r={4.5}
              fill={color}
              onPress={() => setSelectedRecord(record)}
            />
          ))}
          <SvgText
            x={width / 2}
            y={198}
            fontSize={10}
            fontWeight="600"
            fill={colors.muted}
            textAnchor="middle"
          >
            Vaca / registro
          </SvgText>
          <SvgText
            x={10}
            y={96}
            fontSize={10}
            fontWeight="600"
            fill={colors.muted}
            textAnchor="middle"
            rotation={-90}
            origin="10, 96"
          >
            Peso (kg)
          </SvgText>
        </Svg>
      )}
      <Text style={styles.muted}>Toca un punto para ver el peso y la fecha del registro.</Text>
      <Modal
        visible={Boolean(selectedRecord)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedRecord(null)}
      >
        <Pressable style={styles.pointModalBackdrop} onPress={() => setSelectedRecord(null)}>
          <Pressable style={styles.pointModal} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.pointModalTitle}>Detalle del pesaje</Text>
            <Text style={styles.pointModalLabel}>Vaca</Text>
            <Text style={styles.pointModalValue}>{selectedRecord?.label}</Text>
            <Text style={styles.pointModalLabel}>Peso</Text>
            <Text style={styles.pointModalValue}>{grouped(selectedRecord?.value ?? 0, 1)} kg</Text>
            <Text style={styles.pointModalLabel}>Fecha</Text>
            <Text style={styles.pointModalValue}>{recordDate(selectedRecord?.date)}</Text>
            <Pressable style={styles.pointModalButton} onPress={() => setSelectedRecord(null)}>
              <Text style={styles.pointModalButtonText}>Cerrar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function LinePanel({
  series,
  months,
  maximum,
  format,
  yLabel,
}: {
  series: Series;
  months: Month[];
  maximum: number;
  format: (value: number) => string;
  yLabel: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const height = 200;
  const left = 58;
  const right = 14;
  const top = 16;
  const bottom = 28;
  const innerWidth = Math.max(1, width - left - right);
  const innerHeight = height - top - bottom;
  const ceiling = niceCeiling(maximum);
  const last = Math.max(1, series.values.length - 1);
  const points = series.values.map((value, index) => ({
    x: left + (innerWidth * index) / last,
    y: top + innerHeight - (Math.max(0, value) / ceiling) * innerHeight,
    value,
  }));
  const path = points.reduce((result, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1] ?? point;
    const middle = (previous.x + point.x) / 2;
    return `${result} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const baseline = top + innerHeight;
  const area = `${path} L ${points.at(-1)?.x ?? left} ${baseline} L ${left} ${baseline} Z`;
  const shown = active ?? last;
  const point = points[shown];
  const previous = shown > 0 ? (points[shown - 1]?.value ?? null) : null;
  const change =
    point && previous !== null && previous
      ? ((point.value - previous) / Math.abs(previous)) * 100
      : null;
  const gradientId = `fill-${series.id}`;

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const pick = (x: number) =>
    setActive(Math.min(last, Math.max(0, Math.round(((x - left) / innerWidth) * last))));

  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View style={styles.statLabelRow}>
          <View style={[styles.dot, { backgroundColor: series.color }]} />
          <Text style={styles.panelLabel}>{series.label}</Text>
        </View>
        <Text style={styles.panelValue}>{format(series.values.at(-1) ?? 0)}</Text>
      </View>

      {point && (
        <View style={styles.tooltip} accessibilityLiveRegion="polite">
          <Text style={styles.tooltipValue}>{format(point.value)}</Text>
          <Text style={styles.tooltipMonth}>{months[shown]?.long}</Text>
          {change !== null && (
            <Text style={styles.tooltipChange}>
              {change > 0 ? '▲' : change < 0 ? '▼' : '•'} {grouped(Math.abs(change), 1)}% vs. mes
              anterior
            </Text>
          )}
        </View>
      )}

      <View
        onLayout={onLayout}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => pick(event.nativeEvent.locationX)}
        onResponderMove={(event) => pick(event.nativeEvent.locationX)}
        accessibilityLabel={`${series.label} de los últimos ${months.length} meses`}
      >
        {width > 0 && (
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={series.color} stopOpacity={0.16} />
                <Stop offset="100%" stopColor={series.color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
              <Line
                key={`grid-${ratio}`}
                x1={left}
                x2={width - right}
                y1={top + innerHeight * ratio}
                y2={top + innerHeight * ratio}
                stroke={colors.border}
                strokeWidth={1}
              />
            ))}
            {[0, 0.5, 1].map((ratio) => (
              <SvgText
                key={`tick-${ratio}`}
                x={left - 8}
                y={top + innerHeight * ratio + 4}
                fontSize={10}
                fill={colors.muted}
                textAnchor="end"
              >
                {compact(ceiling * (1 - ratio))}
              </SvgText>
            ))}
            {months.map((month, index) => (
              <SvgText
                key={month.key}
                x={left + (innerWidth * index) / last}
                y={height - 8}
                fontSize={10}
                fontWeight={index === shown ? '700' : '400'}
                fill={index === shown ? colors.text : colors.muted}
                textAnchor="middle"
              >
                {month.label}
              </SvgText>
            ))}
            <SvgText
              x={left + innerWidth / 2}
              y={height - 1}
              fontSize={9}
              fontWeight="600"
              fill={colors.muted}
              textAnchor="middle"
            >
              Fecha
            </SvgText>
            <SvgText
              x={12}
              y={top + innerHeight / 2}
              fontSize={9}
              fontWeight="600"
              fill={colors.muted}
              textAnchor="middle"
              rotation={-90}
              origin={`12, ${top + innerHeight / 2}`}
            >
              {yLabel}
            </SvgText>
            {points.length > 0 && <Path d={area} fill={`url(#${gradientId})`} />}
            {point && (
              <Line
                x1={point.x}
                x2={point.x}
                y1={top}
                y2={baseline}
                stroke={colors.inputBorder}
                strokeDasharray="4 4"
              />
            )}
            {points.length > 0 && (
              <Path d={path} fill="none" stroke={series.color} strokeWidth={2.5} />
            )}
            {points.map((item, index) => (
              <Circle
                key={index}
                cx={item.x}
                cy={item.y}
                r={index === shown ? 6 : 4}
                fill={colors.surface}
                stroke={series.color}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    title: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, color: colors.text },
    muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
    selectorLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.muted,
      marginBottom: spacing.s2,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    dateFilters: { gap: spacing.s2 },
    resetButton: { alignSelf: 'flex-start', paddingVertical: spacing.s2 },
    resetText: { color: colors.green600, fontSize: 13, fontWeight: '700' },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 36,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
    detailToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s2,
      minHeight: 42,
      paddingHorizontal: spacing.s3,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
    },
    detailToggleActive: { borderColor: colors.green600, backgroundColor: colors.surfaceMuted },
    check: {
      width: 16,
      height: 16,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: colors.inputBorder,
    },
    checkActive: { borderColor: colors.green600, backgroundColor: colors.green600 },
    pressed: { transform: [{ scale: 0.97 }] },
    animalSearch: {
      gap: spacing.s2,
      padding: spacing.s3,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceMuted,
    },
    animalOption: {
      minHeight: 42,
      paddingHorizontal: spacing.s3,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      backgroundColor: colors.surface,
    },
    animalOptionText: { color: colors.text, fontSize: 13, fontWeight: '600' },
    dot: { width: 10, height: 10, borderRadius: 5 },
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    stat: {
      flexGrow: 1,
      flexBasis: '45%',
      gap: 2,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    statLabel: { fontSize: 12, fontWeight: '600', color: colors.muted, flexShrink: 1 },
    statValue: { fontSize: 18, fontWeight: '800', color: colors.text },
    statChange: { fontSize: 11, fontWeight: '600' },
    panel: {
      gap: spacing.s2,
      paddingTop: spacing.s3,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    panelTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
    pointModalBackdrop: {
      flex: 1,
      padding: spacing.s4,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(9, 24, 18, 0.58)',
    },
    pointModal: {
      width: '100%',
      maxWidth: 430,
      padding: spacing.s4,
      gap: spacing.s2,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    pointModalTitle: {
      marginBottom: spacing.s2,
      color: colors.text,
      fontSize: 19,
      fontWeight: '800',
    },
    pointModalLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
    pointModalValue: {
      marginBottom: spacing.s2,
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
    },
    pointModalButton: {
      minHeight: 44,
      marginTop: spacing.s2,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: colors.green600,
    },
    pointModalButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
    panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    panelLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
    panelValue: { fontSize: 15, fontWeight: '800', color: colors.text },
    tooltip: {
      alignSelf: 'flex-start',
      paddingHorizontal: spacing.s3,
      paddingVertical: spacing.s2,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tooltipValue: { fontSize: 15, fontWeight: '800', color: colors.text },
    tooltipMonth: { fontSize: 12, color: colors.muted, textTransform: 'capitalize' },
    tooltipChange: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  });
