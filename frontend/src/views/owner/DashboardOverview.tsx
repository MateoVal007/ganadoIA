import type React from 'react';
import { useRef, useState, useEffect } from 'react';
import styles from './OwnerDashboard.module.css';
import { date, text, num, todayLocal } from '../../utils/owner-format';
import { Empty, Card, Metrics, Metric, Table } from './DashboardWidgets';
import {
  X,
  Search,
  CheckCircle2,
  Warehouse,
  Beef,
  HeartPulse,
  Building2,
  Bell,
} from 'lucide-react';
import type { OwnerData } from '../../models/owner-dashboard.model';
import type { AuthUser } from '../../models/auth.model';

type ChartSeries = { label: string; color: string; values: number[] };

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

const compactNumber = (value: number) =>
  new Intl.NumberFormat('es-BO', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

type ChartMonth = { key: string; label: string; long: string };

function LineChartPanel({
  series,
  months,
  maximum,
  format,
  yLabel,
}: {
  series: ChartSeries & { id: string };
  months: ChartMonth[];
  maximum: number;
  format: (value: number) => string;
  yLabel: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);
  const width = 820,
    height = 280,
    left = 56,
    right = 24,
    top = 24,
    bottom = 40,
    innerWidth = width - left - right,
    innerHeight = height - top - bottom;
  const ceiling = niceCeiling(maximum);
  const last = Math.max(1, series.values.length - 1);
  const points = series.values.map((value, index) => ({
    x: left + (innerWidth * index) / last,
    y: top + innerHeight - (Math.max(0, value) / ceiling) * innerHeight,
    value,
  }));
  const path = points.reduce((result, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const middle = (previous.x + point.x) / 2;
    return `${result} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const baseline = top + innerHeight;
  const area = `${path} L ${points.at(-1)?.x ?? left} ${baseline} L ${left} ${baseline} Z`;
  const gradientId = `chart-fill-${series.id}`;
  // Traduce un índice de mes a coordenadas en píxeles del marco (sirve con scroll horizontal).
  const locate = (index: number) => {
    const box = svg.current?.getBoundingClientRect();
    const outer = frame.current?.getBoundingClientRect();
    const point = points[index];
    if (!box || !outer || !point) return null;
    return {
      index,
      x: box.left - outer.left + (point.x / width) * box.width,
      y: box.top - outer.top + (point.y / height) * box.height,
    };
  };
  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width;
    const index = Math.min(last, Math.max(0, Math.round(((x - left) / innerWidth) * last)));
    if (index !== hover?.index) setHover(locate(index));
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = hover?.index ?? last;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : Math.min(last, Math.max(0, current + (event.key === 'ArrowRight' ? 1 : -1)));
    setHover(locate(next));
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const active = hover ? points[hover.index] : null;
  const previous = hover && hover.index > 0 ? points[hover.index - 1].value : null;
  const change =
    active && previous !== null
      ? previous
        ? ((active.value - previous) / Math.abs(previous)) * 100
        : null
      : null;
  return (
    <section className={styles.chartPanel}>
      <header>
        <span>
          <i style={{ background: series.color }} />
          {series.label}
        </span>
        <strong>{format(series.values.at(-1) ?? 0)}</strong>
      </header>
      <div
        className={styles.chartFrame}
        ref={frame}
        tabIndex={0}
        role="slider"
        aria-label={`${series.label}: usa las flechas para recorrer los meses`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={hover?.index ?? last}
        aria-valuetext={format(points[hover?.index ?? last]?.value ?? 0)}
        onKeyDown={onKeyDown}
        onFocus={() => !hover && setHover(locate(last))}
        onBlur={() => setHover(null)}
      >
        <div className={styles.lineChart}>
          <svg
            ref={svg}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${series.label} de los últimos ${months.length} meses`}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
            style={{ '--series': series.color } as React.CSSProperties}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series.color} stopOpacity="0.16" />
                <stop offset="100%" stopColor={series.color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((ratio) => (
              <g key={ratio} className={styles.gridRow}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={top + innerHeight * ratio}
                  y2={top + innerHeight * ratio}
                />
                <text x={left - 12} y={top + innerHeight * ratio + 4} textAnchor="end">
                  {compactNumber(ceiling * (1 - ratio))}
                </text>
              </g>
            ))}
            {months.map((month, index) => (
              <text
                key={month.key}
                className={hover?.index === index ? styles.activeTick : undefined}
                x={left + (innerWidth * index) / last}
                y={height - 12}
                textAnchor="middle"
              >
                {month.label}
              </text>
            ))}
            <text
              className={styles.axisLabel}
              x={left + innerWidth / 2}
              y={height - 1}
              textAnchor="middle"
            >
              Fecha
            </text>
            <text
              className={styles.axisLabel}
              x="12"
              y={top + innerHeight / 2}
              textAnchor="middle"
              transform={`rotate(-90 12 ${top + innerHeight / 2})`}
            >
              {yLabel}
            </text>
            <path className={styles.chartArea} d={area} fill={`url(#${gradientId})`} />
            {active && (
              <line
                className={styles.crosshair}
                x1={active.x}
                x2={active.x}
                y1={top}
                y2={baseline}
              />
            )}
            <path className={styles.chartLine} d={path} pathLength={1} />
            {points.map((point, index) => (
              <circle
                key={index}
                className={hover?.index === index ? styles.activePoint : undefined}
                cx={point.x}
                cy={point.y}
                r={hover?.index === index ? 6 : 4}
                style={{ animationDelay: `${500 + index * 60}ms` }}
              />
            ))}
            <rect
              className={styles.hitArea}
              x={left - 16}
              y={top}
              width={innerWidth + 32}
              height={innerHeight + 8}
            />
          </svg>
        </div>
        {hover && active && (
          <div
            className={styles.chartTooltip}
            data-edge={hover.index === 0 ? 'start' : hover.index === last ? 'end' : undefined}
            style={{ left: hover.x, top: hover.y }}
            role="status"
          >
            <strong>{format(active.value)}</strong>
            <span>
              <i style={{ background: series.color }} />
              {months[hover.index]?.long}
            </span>
            {change !== null && (
              <small data-trend={change > 0 ? 'up' : change < 0 ? 'down' : 'flat'}>
                {change > 0 ? '▲' : change < 0 ? '▼' : '•'}{' '}
                {Math.abs(change).toLocaleString('es-BO', { maximumFractionDigits: 1 })}% vs. mes
                anterior
              </small>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function RecordScatterPanel({
  title,
  color,
  records,
  format,
  yLabel,
  showTime = false,
}: {
  title: string;
  color: string;
  records: Array<{ date: unknown; value: number; label: string }>;
  format: (value: number) => string;
  yLabel: string;
  showTime?: boolean;
}) {
  const recordDate = (value: unknown) => {
    const day = date(value);
    if (!showTime || !value) return day;
    const time = new Intl.DateTimeFormat('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(String(value)));
    return `${day} · ${time}`;
  };
  const [selectedRecord, setSelectedRecord] = useState<{
    date: unknown;
    value: number;
    label: string;
  } | null>(null);
  useEffect(() => {
    if (!selectedRecord) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedRecord(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedRecord]);
  const sorted = [...records]
    .filter((record) => !Number.isNaN(new Date(String(record.date)).getTime()))
    .sort((a, b) => new Date(String(a.date)).getTime() - new Date(String(b.date)).getTime());
  const maximum = Math.max(1, ...sorted.map((record) => record.value));
  const points = sorted.map((record, index) => ({
    x: sorted.length === 1 ? 426 : 56 + (index / (sorted.length - 1)) * 740,
    y: 240 - (record.value / maximum) * 210,
  }));
  return (
    <>
      <section className={styles.chartPanel}>
        <header>
          <span>
            <i style={{ background: color }} />
            {title} · detalle por registro
          </span>
          <strong>{sorted.length} punto(s)</strong>
        </header>
        {sorted.length ? (
          <div className={styles.scatterWrap}>
            <svg
              viewBox="0 0 820 280"
              role="img"
              aria-label={`${title}: cada punto es un registro`}
            >
              {[0, 1, 2, 3, 4].map((tick) => (
                <g key={tick}>
                  <line x1="56" x2="796" y1={24 + tick * 54} y2={24 + tick * 54} />
                  <text className={styles.tickLabel} x="50" y={28 + tick * 54} textAnchor="end">
                    {format(maximum * (1 - tick / 4))}
                  </text>
                </g>
              ))}
              {points.length > 1 && (
                <polyline
                  points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity="0.75"
                />
              )}
              {sorted.map((record, index) => {
                const point = points[index];
                return (
                  <circle
                    key={`${record.label}-${index}`}
                    cx={point?.x}
                    cy={point?.y}
                    r="5"
                    fill={color}
                    role="button"
                    tabIndex={0}
                    aria-label={`Ver detalle de ${record.label}, ${format(record.value)}, ${recordDate(record.date)}`}
                    onClick={() => setSelectedRecord(record)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedRecord(record);
                      }
                    }}
                  >
                    <title>{`${record.label}: ${format(record.value)} · ${recordDate(record.date)}`}</title>
                  </circle>
                );
              })}
              <text className={styles.axisLabel} x="426" y="274" textAnchor="middle">
                Fecha
              </text>
              <text
                className={styles.axisLabel}
                x="15"
                y="135"
                textAnchor="middle"
                transform="rotate(-90 15 135)"
              >
                {yLabel}
              </text>
            </svg>
            <p className={styles.muted}>
              Cada punto representa un registro individual; haz clic, toca o posa el cursor para ver
              su detalle.
            </p>
          </div>
        ) : (
          <Empty label="No hay registros en los últimos seis meses." />
        )}
      </section>
      {selectedRecord && (
        <div
          role="presentation"
          className={styles.modalBackdrop}
          onMouseDown={() => setSelectedRecord(null)}
        >
          <section
            className={`${styles.modal} ${styles.pointDetailModal}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="point-detail-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <h2 id="point-detail-title">Detalle del registro</h2>
                <span>{title}</span>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setSelectedRecord(null)}
                autoFocus
              >
                <X />
              </button>
            </header>
            <dl className={styles.pointDetailList}>
              <div>
                <dt>Registro</dt>
                <dd>{selectedRecord.label}</dd>
              </div>
              <div>
                <dt>{yLabel}</dt>
                <dd>{format(selectedRecord.value)}</dd>
              </div>
              <div>
                <dt>{showTime ? 'Fecha y hora' : 'Fecha'}</dt>
                <dd>{recordDate(selectedRecord.date)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </>
  );
}

function DashboardChart({ data, role }: { data: OwnerData; role: AuthUser['role'] }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showEveryRecord, setShowEveryRecord] = useState(false);
  const [animalSearch, setAnimalSearch] = useState('');
  const animalChoices = data.animals
    .map((animal) => ({
      id: text(animal.id),
      label: `${text(animal.code)} · Caravana ${text(animal.earTag)}`,
    }))
    .filter((animal) => data.weights.some((weight) => text(weight.animalId) === animal.id));
  const normalizedAnimalSearch = animalSearch.trim().toLocaleLowerCase('es');
  const animalMatches = normalizedAnimalSearch
    ? animalChoices.filter((animal) =>
        animal.label.toLocaleLowerCase('es').includes(normalizedAnimalSearch),
      )
    : [];
  const selectedAnimal =
    animalChoices.find(
      (animal) => animal.label.toLocaleLowerCase('es') === normalizedAnimalSearch,
    ) ?? (animalMatches.length === 1 ? animalMatches[0] : undefined);
  const animalWeightHistory = selectedAnimal
    ? data.weights
        .filter((weight) => text(weight.animalId) === selectedAnimal.id)
        .map((weight) => ({
          date: weight.weighingDate,
          value: num(weight.weight),
          label: selectedAnimal.label,
        }))
    : [];
  const customRange = Boolean(startDate && endDate);
  const inDashboardRange = (value: unknown) => {
    if (!customRange) return true;
    const time = new Date(String(value ?? '')).getTime();
    return (
      !Number.isNaN(time) &&
      time >= new Date(`${startDate}T00:00:00`).getTime() &&
      time <= new Date(`${endDate}T23:59:59.999`).getTime()
    );
  };
  const months = (() => {
    if (customRange) {
      const cursor = new Date(`${startDate}T12:00:00`);
      const limit = new Date(`${endDate}T12:00:00`);
      const result: Date[] = [];
      cursor.setDate(1);
      limit.setDate(1);
      while (cursor <= limit && result.length < 36) {
        result.push(new Date(cursor));
        cursor.setMonth(cursor.getMonth() + 1);
      }
      return result;
    }
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date();
      month.setDate(1);
      month.setMonth(month.getMonth() - (5 - index));
      return month;
    });
  })().map((month) => {
    return {
      key: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('es-BO', { month: 'short' }).format(month).replace('.', ''),
      long: new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' }).format(month),
    };
  });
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
  const financeIncome = data.finances.filter(
    (item) => item.type === 'INCOME' && inDashboardRange(item.transactionDate),
  );
  const financeExpense = data.finances.filter(
    (item) => item.type === 'EXPENSE' && inDashboardRange(item.transactionDate),
  );
  const weightsByMonth = months.map(({ key }) => {
    const values = data.weights
      .filter((item) => inDashboardRange(item.weighingDate) && monthKey(item.weighingDate) === key)
      .map((item) => num(item.weight));
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  });
  const availableSeries: Array<ChartSeries & { id: string }> = [];
  if (['RANCH_OWNER', 'CO_OWNER', 'PARTNER'].includes(role)) {
    availableSeries.push(
      {
        id: 'income',
        label: 'Ingresos',
        color: '#188754',
        values: sumByMonth(financeIncome, 'transactionDate', 'amount'),
      },
      {
        id: 'expenses',
        label: 'Gastos',
        color: '#d14343',
        values: sumByMonth(financeExpense, 'transactionDate', 'amount'),
      },
    );
  }
  if (['RANCH_OWNER', 'CO_OWNER', 'VETERINARIAN'].includes(role))
    availableSeries.push(
      {
        id: 'weights',
        label: 'Peso promedio (kg)',
        color: '#2878c8',
        values: weightsByMonth,
      },
      {
        id: 'vaccinations',
        label: 'Vacunaciones',
        color: '#00a7a7',
        values: sumByMonth(
          data.vaccinations.filter((row) => inDashboardRange(row.applicationDate)),
          'applicationDate',
        ),
      },
      {
        id: 'treatments',
        label: 'Tratamientos',
        color: '#8b5fc7',
        values: sumByMonth(
          data.treatments.filter((row) => inDashboardRange(row.startDate)),
          'startDate',
        ),
      },
    );
  if (['RANCH_OWNER', 'CO_OWNER', 'FIELD_COLLABORATOR'].includes(role))
    availableSeries.push({
      id: 'feeding',
      label: 'Planes de alimentación',
      color: '#c57a19',
      values: sumByMonth(
        data.feedingPlans.filter((row) => inDashboardRange(row.startDate)),
        'startDate',
      ),
    });
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    availableSeries
      .slice(0, ['RANCH_OWNER', 'CO_OWNER', 'PARTNER'].includes(role) ? 2 : 1)
      .map((series) => series.id),
  );
  if (!availableSeries.length) return null;
  const selectedSeries = availableSeries.filter((series) => selectedIds.includes(series.id));
  const toggleSeries = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.length === 1
          ? current
          : current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  const financeIds = new Set(['income', 'expenses']);
  const financeOnly = selectedSeries.every((series) => financeIds.has(series.id));
  const maximum = Math.max(1, ...selectedSeries.flatMap((series) => series.values));
  const seriesMaximum = (series: ChartSeries & { id: string }) =>
    financeOnly ? maximum : Math.max(1, ...series.values);
  const formatSeriesValue = (series: ChartSeries & { id: string }, value: number) => {
    if (financeIds.has(series.id)) return `Bs ${value.toLocaleString('es-BO')}`;
    if (series.id === 'weights')
      return `${value.toLocaleString('es-BO', { maximumFractionDigits: 1 })} kg`;
    return value.toLocaleString('es-BO');
  };
  return (
    <Card className={styles.dashboardChart}>
      <div className={styles.chartHeader}>
        <div>
          <h2>Evolución del rancho</h2>
          <p className={styles.muted}>
            {financeOnly
              ? 'Compara valores mensuales en una misma escala.'
              : 'Compara la evolución relativa de indicadores con distintas unidades.'}
          </p>
        </div>
        <div className={styles.chartDateFilters}>
          <label htmlFor="dashboard-start-date">
            Desde
            <input
              id="dashboard-start-date"
              type="date"
              value={startDate}
              max={endDate || todayLocal()}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label htmlFor="dashboard-end-date">
            Hasta
            <input
              id="dashboard-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              max={todayLocal()}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
          {customRange && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
            >
              Restablecer
            </button>
          )}
        </div>
        <label className={styles.precisionToggle}>
          <input
            type="checkbox"
            checked={showEveryRecord}
            onChange={(event) => setShowEveryRecord(event.target.checked)}
          />
          Mostrar cada registro
        </label>
        <details className={styles.chartSelector}>
          <summary>Indicadores ({selectedSeries.length})</summary>
          <fieldset className={styles.chartChoices}>
            <legend>Indicadores visibles</legend>
            {availableSeries.map((series) => (
              <label key={series.id}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(series.id)}
                  onChange={() => toggleSeries(series.id)}
                />
                <i style={{ background: series.color }} />
                {series.label}
              </label>
            ))}
          </fieldset>
        </details>
      </div>
      <div className={styles.chartStats}>
        {selectedSeries.map((series) => {
          const current = series.values.at(-1) ?? 0;
          const previous = series.values.at(-2) ?? 0;
          const change = previous ? ((current - previous) / previous) * 100 : 0;
          // En gastos y tratamientos, subir no es una buena noticia.
          const upIsBad = series.id === 'expenses' || series.id === 'treatments';
          const tone = change === 0 ? 'flat' : change > 0 !== upIsBad ? 'good' : 'bad';
          const peak = Math.max(1, ...series.values);
          const spark = series.values
            .map((value, index) => {
              const x = (index / Math.max(1, series.values.length - 1)) * 100;
              const y = 26 - (Math.max(0, value) / peak) * 22;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <article key={series.id}>
              <span>
                <i style={{ background: series.color }} />
                {series.label}
              </span>
              <strong>{formatSeriesValue(series, current)}</strong>
              <small data-tone={tone}>
                {change > 0 ? '▲' : change < 0 ? '▼' : '•'}{' '}
                {Math.abs(change).toLocaleString('es-BO', { maximumFractionDigits: 1 })}% frente al
                mes anterior
              </small>
              <svg
                className={styles.sparkline}
                viewBox="0 0 100 30"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline points={spark} style={{ stroke: series.color }} />
              </svg>
            </article>
          );
        })}
      </div>
      <section className={styles.animalHistorySearch} aria-labelledby="animal-history-title">
        <div>
          <h3 id="animal-history-title">Historial de pesajes por vaca</h3>
          <p className={styles.muted}>
            Busca por código o caravana para revisar la evolución individual.
          </p>
        </div>
        <label htmlFor="dashboard-animal-search">
          Vaca
          <span>
            <Search size={17} aria-hidden="true" />
            <input
              id="dashboard-animal-search"
              type="search"
              list="dashboard-animal-options"
              value={animalSearch}
              onChange={(event) => setAnimalSearch(event.target.value)}
              placeholder="Código o caravana"
              autoComplete="off"
            />
          </span>
        </label>
        <datalist id="dashboard-animal-options">
          {animalChoices.map((animal) => (
            <option key={animal.id} value={animal.label} />
          ))}
        </datalist>
        {animalSearch && !selectedAnimal && (
          <p className={styles.animalSearchHint}>
            {animalMatches.length
              ? `${animalMatches.length} coincidencias. Sigue escribiendo o selecciona una sugerencia.`
              : 'No hay pesajes asociados a ese código o caravana.'}
          </p>
        )}
      </section>
      {selectedAnimal && (
        <div className={styles.animalHistoryChart}>
          <RecordScatterPanel
            title={`Historial de pesajes · ${selectedAnimal.label}`}
            color="#2878c8"
            records={animalWeightHistory}
            showTime
            format={(value) => `${value.toLocaleString('es-BO', { maximumFractionDigits: 1 })} kg`}
            yLabel="Peso (kg)"
          />
        </div>
      )}
      <div className={styles.chartPanels}>
        {selectedSeries.map((activeSeries) =>
          showEveryRecord && ['weights', 'income', 'expenses'].includes(activeSeries.id) ? (
            <RecordScatterPanel
              key={activeSeries.id}
              showTime={activeSeries.id === 'weights'}
              title={activeSeries.label}
              color={activeSeries.color}
              format={(value) => formatSeriesValue(activeSeries, value)}
              yLabel={activeSeries.id === 'weights' ? 'Peso (kg)' : 'Monto (Bs)'}
              records={(activeSeries.id === 'weights'
                ? data.weights
                    .filter((row) => inDashboardRange(row.weighingDate))
                    .map((row) => ({
                      date: row.weighingDate,
                      value: num(row.weight),
                      label: `${text(row.code)} · Caravana ${text(row.earTag)}`,
                    }))
                : data.finances
                    .filter((row) => inDashboardRange(row.transactionDate))
                    .filter(
                      (row) => row.type === (activeSeries.id === 'income' ? 'INCOME' : 'EXPENSE'),
                    )
                    .map((row) => ({
                      date: row.transactionDate,
                      value: num(row.amount),
                      label: text(row.category),
                    }))
              ).filter((row) => monthKey(row.date) >= months[0].key)}
            />
          ) : (
            <LineChartPanel
              key={activeSeries.id}
              series={activeSeries}
              months={months}
              maximum={seriesMaximum(activeSeries)}
              format={(value) => formatSeriesValue(activeSeries, value)}
              yLabel={
                financeIds.has(activeSeries.id)
                  ? 'Monto (Bs)'
                  : activeSeries.id === 'weights'
                    ? 'Peso (kg)'
                    : 'Cantidad'
              }
            />
          ),
        )}
      </div>
    </Card>
  );
}

export function Dashboard({
  data,
  role,
  onSelect,
  onInvitationRespond,
}: {
  data: OwnerData;
  role: AuthUser['role'];
  onSelect: (id: number) => void;
  onInvitationRespond: (id: number, accept: boolean) => void;
}) {
  const unread = data.notifications.filter((n) => !n.isRead).length,
    active = data.treatments.filter((t) => t.status === 'ACTIVE').length;
  return (
    <>
      {data.pendingInvitations.length > 0 && (
        <Card>
          <h2>Invitaciones pendientes</h2>
          <p className={styles.muted}>Confirma si deseas participar en estos ranchos.</p>
          <div className={styles.invitationList}>
            {data.pendingInvitations.map((invitation) => (
              <div className={styles.invitationRow} key={text(invitation.id)}>
                <div>
                  <strong>{text(invitation.ranchName)}</strong>
                  <span>
                    {text(invitation.organizationName)} · {text(invitation.role)}
                  </span>
                </div>
                <div className={styles.invitationActions}>
                  <button
                    type="button"
                    className={styles.rejectInvitation}
                    onClick={() => onInvitationRespond(num(invitation.id), false)}
                  >
                    Rechazar
                  </button>
                  <button
                    type="button"
                    className={styles.primary}
                    onClick={() => onInvitationRespond(num(invitation.id), true)}
                  >
                    <CheckCircle2 size={17} />
                    Aceptar invitación
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      {role !== 'RANCH_OWNER' && role !== 'CO_OWNER' && (
        <Card>
          <h2>Ranchos asignados</h2>
          <p className={styles.muted}>Selecciona el rancho en el que deseas trabajar.</p>
          <div className={styles.zoneGrid}>
            {data.ranches.map((ranch) => (
              <button
                type="button"
                className={styles.zone}
                key={text(ranch.ranchId)}
                onClick={() => onSelect(num(ranch.ranchId))}
              >
                <Warehouse />
                <strong>{text(ranch.ranchName)}</strong>
                <span>{text(ranch.organizationName)}</span>
                <small>
                  {text(ranch.city)} · {text(ranch.country)}
                </small>
              </button>
            ))}
          </div>
        </Card>
      )}
      <Metrics>
        <Metric label="TOTAL ANIMALES" value={String(data.animals.length)} Icon={Beef} />
        <Metric label="EN TRATAMIENTO" value={String(active)} Icon={HeartPulse} />
        <Metric label="ZONAS ACTIVAS" value={String(data.zones.length)} Icon={Building2} />
        <Metric label="ALERTAS SIN LEER" value={String(unread)} Icon={Bell} />
      </Metrics>
      <DashboardChart data={data} role={role} />
      <div className={styles.twoColumns}>
        <Card>
          <h2>Animales recientes</h2>
          <Table
            headers={['CÓDIGO', 'CARAVANA', 'RAZA', 'PESO', 'ZONA', 'ALIMENTACIÓN']}
            rows={data.animals
              .slice(0, 5)
              .map((a) => [
                text(a.code),
                text(a.earTag),
                text(a.breed),
                `${text(a.weight, '0')} kg`,
                text(a.zone),
                text(a.feedingPlan, 'Sin plan'),
              ])}
          />
        </Card>
        <Card>
          <h2>Alertas recientes</h2>
          {data.notifications.length ? (
            data.notifications.slice(0, 5).map((n) => (
              <div className={styles.alert} key={text(n.id)}>
                <Bell size={17} />
                <div>
                  <strong>{text(n.title)}</strong>
                  <span>{text(n.body)}</span>
                </div>
              </div>
            ))
          ) : (
            <Empty label="No existen alertas registradas." />
          )}
        </Card>
      </div>
    </>
  );
}
