import {
  text,
  money,
  translatedText,
  todayLocal,
  datetimeLocal,
  date,
  num,
} from '../../utils/owner-format';
import { Card, Empty } from './DashboardWidgets';
import styles from './OwnerDashboard.module.css';
import type { OwnerData } from '../../models/owner-dashboard.model';
import { useState } from 'react';
import { FileDown, Download, ClipboardList } from 'lucide-react';

type ReportSection = {
  title: string;
  headers: string[];
  rows: string[][];
};

type ReportDatum = { label: string; value: number };

type ReportChartData = {
  module: string;
  title: string;
  kind?: 'bar' | 'donut';
  data: ReportDatum[];
  money?: boolean;
};

const safeHtml = (value: unknown) =>
  text(value, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

function printReport(
  title: string,
  ranch: string,
  sections: ReportSection[],
  charts: ReportChartData[] = [],
) {
  const popup = window.open('', '_blank');
  if (!popup) return;
  popup.opener = null;
  const isGeneralReport = sections.length > 1;
  const chartHtml = (visual: ReportChartData) => {
    const visible = visual.data.filter((item) => item.value > 0).slice(0, 8);
    const total = visible.reduce((sum, item) => sum + item.value, 0);
    let progress = 0;
    const gradient = visible
      .map((item, index) => {
        const start = total ? (progress / total) * 100 : 0;
        progress += item.value;
        const end = total ? (progress / total) * 100 : 0;
        return `${reportPalette[index % reportPalette.length]} ${start}% ${end}%`;
      })
      .join(',');
    if (!visible.length)
      return `<section class="chart"><h2>${safeHtml(visual.title)}</h2><p class="count">Sin datos para el periodo seleccionado.</p></section>`;
    if (visual.kind === 'donut')
      return `<section class="chart"><h2>${safeHtml(visual.title)}</h2><div class="donut-layout"><div class="donut" style="background:conic-gradient(${gradient})"><span>${safeHtml(visual.money ? money(total) : total)}</span></div><div class="legend">${visible.map((item, index) => `<div><i style="background:${reportPalette[index % reportPalette.length]}"></i><span>${safeHtml(item.label)}</span><b>${safeHtml(visual.money ? money(item.value) : item.value)}</b></div>`).join('')}</div></div></section>`;
    const peak = Math.max(1, ...visible.map((item) => item.value));
    return `<section class="chart"><h2>${safeHtml(visual.title)}</h2><div class="bars">${visible.map((item, index) => `<div><span>${safeHtml(item.label)}</span><i style="width:${(item.value / peak) * 100}%;background:${reportPalette[index % reportPalette.length]}"></i><b>${safeHtml(visual.money ? money(item.value) : item.value)}</b></div>`).join('')}</div><div class="axis"><span>Categoría</span><span>${visual.money ? 'Monto (Bs)' : 'Cantidad'}</span></div></section>`;
  };
  const content = sections
    .map((section) => {
      const moduleName = section.title === 'Zonas y corrales' ? 'Zonas' : section.title;
      const sectionCharts = isGeneralReport
        ? charts
            .filter((visual) => visual.module === moduleName)
            .map(chartHtml)
            .join('')
        : '';
      return `<section><h2>${safeHtml(section.title)}</h2><p class="count">${section.rows.length} registro(s)</p>
      <div class="table"><table><thead><tr>${section.headers.map((h) => `<th>${safeHtml(h)}</th>`).join('')}</tr></thead>
      <tbody>${section.rows.length ? section.rows.map((row) => `<tr>${row.map((cell) => `<td>${safeHtml(cell)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${section.headers.length}">Sin registros disponibles</td></tr>`}</tbody></table></div></section>${sectionCharts}`;
    })
    .join('');
  const standaloneCharts = isGeneralReport ? '' : charts.map(chartHtml).join('');
  popup.document
    .write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${safeHtml(title)}</title><style>
    @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{max-width:1500px;margin:0 auto;padding:24px clamp(18px,4vw,64px);font:12px Arial,sans-serif;color:#17352c;background:#f7f9f8}header,section{background:#fff}header{padding:22px 24px 16px;border:1px solid #d7e1dc;border-radius:12px;margin-bottom:24px;box-shadow:inset 0 -3px #14683f}h1{margin:0 0 7px;font-size:25px}h2{margin:0;padding:20px 20px 3px;font-size:17px;color:#14683f}.meta,.count{color:#6a625b}.count{padding:0 20px}.bars{padding:16px 20px}.bars div{display:grid;grid-template-columns:minmax(120px,220px) 1fr minmax(55px,auto);gap:8px;align-items:center;margin:7px 0}.bars i{height:13px;border-radius:99px}.axis{display:flex;padding:0 20px 14px;justify-content:space-between;color:#6a625b;font-size:10px;font-weight:bold}.donut-layout{display:flex;align-items:center;justify-content:center;gap:34px;padding:18px 24px 24px}.donut{width:150px;height:150px;border-radius:50%;display:grid;place-items:center;position:relative}.donut:after{content:'';position:absolute;width:82px;height:82px;border-radius:50%;background:#fff}.donut span{position:relative;z-index:1;font-size:18px;font-weight:700}.legend{min-width:260px}.legend div{display:grid;grid-template-columns:12px 1fr auto;gap:8px;align-items:center;margin:9px 0}.legend i{width:12px;height:12px;border-radius:50%}.table{margin:0 20px 20px;overflow:auto;border:1px solid #ddd6cd;border-radius:8px}table{border-collapse:collapse;width:100%;table-layout:auto}th,td{padding:9px 12px;border-bottom:1px solid #e5ded6;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f3f6f4;font-size:10px;text-transform:uppercase}section{max-width:1320px;margin:0 auto 24px;padding-bottom:1px;border:1px solid #d7e1dc;border-radius:12px;break-inside:avoid}@media(max-width:700px){body{padding:12px}.table{margin:0 10px 12px}h2,.count{padding-left:10px;padding-right:10px}.donut-layout{align-items:flex-start;flex-direction:column}}@media print{body{max-width:none;padding:0;background:#fff}header,section{border-left:0;border-right:0}.table{overflow:visible}}
  </style></head><body><header><h1>${safeHtml(title)}</h1><div class="meta">${safeHtml(ranch)} · Generado ${safeHtml(new Date().toLocaleString('es-BO'))}</div></header>${standaloneCharts}${content}<script>window.onload=()=>setTimeout(()=>window.print(),150)</script></body></html>`);
  popup.document.close();
}

async function downloadReport(
  title: string,
  ranch: string,
  sections: ReportSection[],
  charts: ReportChartData[] = [],
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const document = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = document.internal.pageSize.getWidth();
  let cursor = 18;
  document.setTextColor(20, 104, 63);
  document.setFontSize(20);
  document.text(title, pageWidth / 2, cursor, { align: 'center' });
  cursor += 8;
  document.setTextColor(92, 105, 98);
  document.setFontSize(9);
  document.text(
    `${ranch} · Generado ${new Date().toLocaleString('es-BO')}`,
    pageWidth / 2,
    cursor,
    {
      align: 'center',
    },
  );
  cursor += 9;
  const isGeneralReport = sections.length > 1;
  const addChart = (visual: ReportChartData) => {
    const visible = visual.data.filter((item) => item.value > 0).slice(0, 8);
    if (!visible.length) return;
    if (cursor + 68 > 190) {
      document.addPage();
      cursor = 16;
    }
    const canvas = window.document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 360;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.font = '600 22px Arial';
    context.fillStyle = '#17352c';
    if (visual.kind === 'donut') {
      const total = visible.reduce((sum, item) => sum + item.value, 0);
      let angle = -Math.PI / 2;
      visible.forEach((item, index) => {
        const next = angle + (item.value / total) * Math.PI * 2;
        context.beginPath();
        context.moveTo(185, 180);
        context.arc(185, 180, 125, angle, next);
        context.closePath();
        context.fillStyle = reportPalette[index % reportPalette.length];
        context.fill();
        angle = next;
      });
      context.beginPath();
      context.arc(185, 180, 67, 0, Math.PI * 2);
      context.fillStyle = '#ffffff';
      context.fill();
      context.fillStyle = '#17352c';
      context.textAlign = 'center';
      context.fillText(visual.money ? money(total) : String(total), 185, 188);
      context.textAlign = 'left';
      visible.forEach((item, index) => {
        const y = 55 + index * 34;
        context.fillStyle = reportPalette[index % reportPalette.length];
        context.fillRect(390, y - 16, 18, 18);
        context.fillStyle = '#17352c';
        context.fillText(item.label.slice(0, 30), 422, y);
        context.textAlign = 'right';
        context.fillText(visual.money ? money(item.value) : String(item.value), 850, y);
        context.textAlign = 'left';
      });
    } else {
      const peak = Math.max(1, ...visible.map((item) => item.value));
      visible.forEach((item, index) => {
        const y = 30 + index * 31;
        context.fillStyle = '#17352c';
        context.fillText(item.label.slice(0, 22), 10, y + 18);
        context.fillStyle = reportPalette[index % reportPalette.length];
        context.fillRect(250, y, (item.value / peak) * 500, 20);
        context.fillStyle = '#17352c';
        context.fillText(visual.money ? money(item.value) : String(item.value), 770, y + 18);
      });
    }
    document.setTextColor(20, 104, 63);
    document.setFontSize(12);
    document.text(visual.title, 14, cursor);
    document.addImage(canvas.toDataURL('image/png'), 'PNG', 14, cursor + 4, 135, 54);
    cursor += 64;
  };
  if (!isGeneralReport) charts.forEach(addChart);
  cursor += 4;
  for (const section of sections) {
    if (cursor > 175) {
      document.addPage();
      cursor = 16;
    }
    document.setTextColor(20, 104, 63);
    document.setFontSize(13);
    document.text(section.title, 14, cursor);
    document.setTextColor(92, 105, 98);
    document.setFontSize(8);
    document.text(`${section.rows.length} registro(s)`, pageWidth - 14, cursor, { align: 'right' });
    autoTable(document, {
      startY: cursor + 3,
      head: [section.headers],
      body: section.rows.length ? section.rows : [['Sin registros disponibles']],
      margin: { left: 14, right: 14 },
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [23, 53, 44] },
      headStyles: { fillColor: [20, 104, 63], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 248, 246] },
    });
    cursor =
      ((document as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursor + 15) + 12;
    if (isGeneralReport) {
      const moduleName = section.title === 'Zonas y corrales' ? 'Zonas' : section.title;
      charts.filter((visual) => visual.module === moduleName).forEach(addChart);
    }
  }
  const pages = document.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    document.setPage(page);
    document.setFontSize(8);
    document.setTextColor(110, 120, 115);
    document.text(`Página ${page} de ${pages}`, pageWidth / 2, 202, { align: 'center' });
  }
  const filename = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  document.save(`${filename || 'reporte'}.pdf`);
}

const reportPalette = ['#188754', '#d9a441', '#2878c8', '#8b5fc7', '#d14343', '#00a7a7', '#7a684f'];

const groupReportRows = (
  rows: Array<Record<string, unknown>>,
  field: string,
  fallback = 'Sin especificar',
): ReportDatum[] => {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const label = translatedText(row[field]) || fallback;
    totals.set(label, (totals.get(label) ?? 0) + 1);
  });
  return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

function ReportVisual({
  title,
  data,
  kind = 'bar',
  valueLabel = (value: number) => String(value),
}: {
  title: string;
  data: ReportDatum[];
  kind?: 'bar' | 'donut';
  valueLabel?: (value: number) => string;
}) {
  const visible = data.filter((item) => item.value > 0).slice(0, 8);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  let cursor = 0;
  const gradient = visible
    .map((item, index) => {
      const start = total ? (cursor / total) * 100 : 0;
      cursor += item.value;
      const end = total ? (cursor / total) * 100 : 0;
      return `${reportPalette[index % reportPalette.length]} ${start}% ${end}%`;
    })
    .join(', ');
  return (
    <Card className={styles.reportVisualCard}>
      <h2>{title}</h2>
      {!visible.length ? (
        <Empty label="Sin datos para el periodo seleccionado." />
      ) : kind === 'donut' ? (
        <div className={styles.reportDonutLayout}>
          <div className={styles.reportDonut} style={{ background: `conic-gradient(${gradient})` }}>
            <span>{valueLabel(total)}</span>
          </div>
          <div className={styles.reportLegend}>
            {visible.map((item, index) => (
              <span key={item.label}>
                <i style={{ background: reportPalette[index % reportPalette.length] }} />
                {item.label}
                <strong>{valueLabel(item.value)}</strong>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div>
          {visible.map((item) => (
            <div className={styles.reportBar} key={item.label}>
              <span title={item.label}>{item.label}</span>
              <i
                style={{
                  width: `${Math.max(...visible.map((entry) => entry.value)) ? (item.value / Math.max(...visible.map((entry) => entry.value))) * 100 : 0}%`,
                }}
              />
              <strong>{valueLabel(item.value)}</strong>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function Reportes({ data }: { data: OwnerData }) {
  const now = new Date();
  const [endDate, setEndDate] = useState(todayLocal());
  const [startDate, setStartDate] = useState(() => {
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    return datetimeLocal(start).slice(0, 10);
  });
  const inRange = (value: unknown) => {
    const time = new Date(String(value ?? '')).getTime();
    if (Number.isNaN(time)) return false;
    return (
      time >= new Date(`${startDate}T00:00:00`).getTime() &&
      time <= new Date(`${endDate}T23:59:59.999`).getTime()
    );
  };
  const reportData = {
    ...data,
    movements: data.movements.filter((row) => inRange(row.movementDate)),
    weights: data.weights.filter((row) => inRange(row.weighingDate)),
    vaccinations: data.vaccinations.filter((row) => inRange(row.applicationDate)),
    treatments: data.treatments.filter((row) => inRange(row.startDate)),
    feedingPlans: data.feedingPlans.filter((row) => !row.startDate || inRange(row.startDate)),
    finances: data.finances.filter((row) => inRange(row.transactionDate)),
  };
  const rangeStart = new Date(`${startDate}T00:00:00`).getTime();
  const rangeEnd = new Date(`${endDate}T23:59:59.999`).getTime();
  const rangeDuration = Math.max(86_400_000, rangeEnd - rangeStart + 1);
  const previousStart = rangeStart - rangeDuration;
  const previousEnd = rangeStart - 1;
  const inPreviousRange = (value: unknown) => {
    const time = new Date(String(value ?? '')).getTime();
    return !Number.isNaN(time) && time >= previousStart && time <= previousEnd;
  };
  const sections: ReportSection[] = [
    {
      title: 'Ganado',
      headers: ['Código', 'Caravana', 'Sexo', 'Raza', 'Peso', 'Zona', 'Estado'],
      rows: reportData.animals.map((a) => [
        text(a.code),
        text(a.earTag),
        translatedText(a.sex),
        text(a.breed),
        `${text(a.weight)} kg`,
        text(a.zone),
        translatedText(a.healthStatus),
      ]),
    },
    {
      title: 'Zonas y corrales',
      headers: ['Zona', 'Tipo', 'Capacidad', 'Ocupación'],
      rows: reportData.zones.map((z) => [
        text(z.name),
        text(z.zoneType),
        text(z.capacity),
        text(z.occupancy),
      ]),
    },
    {
      title: 'Movimientos',
      headers: ['Animal', 'Origen', 'Destino', 'Fecha', 'Motivo'],
      rows: reportData.movements.map((m) => [
        text(m.code),
        text(m.origin),
        text(m.destination),
        date(m.movementDate),
        text(m.reason),
      ]),
    },
    {
      title: 'Pesajes',
      headers: ['Animal', 'Fecha', 'Peso', 'Método', 'Responsable'],
      rows: reportData.weights.map((w) => [
        text(w.code),
        date(w.weighingDate),
        `${text(w.weight)} kg`,
        text(w.method),
        text(w.responsible),
      ]),
    },
    {
      title: 'Vacunaciones',
      headers: ['Animal', 'Vacuna', 'Aplicación', 'Dosis', 'Próxima dosis'],
      rows: reportData.vaccinations.map((v) => [
        text(v.code),
        text(v.vaccine),
        date(v.applicationDate),
        `${text(v.dose)} ${text(v.doseUnit, 'mL')}`,
        date(v.nextDoseDate),
      ]),
    },
    {
      title: 'Tratamientos',
      headers: ['Animal', 'Tratamiento', 'Inicio', 'Fin previsto', 'Estado'],
      rows: reportData.treatments.map((t) => [
        text(t.code),
        text(t.name),
        date(t.startDate),
        date(t.expectedEndDate),
        translatedText(t.status),
      ]),
    },
    {
      title: 'Alimentación',
      headers: ['Plan', 'Objetivo', 'Inicio', 'Fin', 'Estado'],
      rows: reportData.feedingPlans.map((p) => [
        text(p.name),
        text(p.objective),
        date(p.startDate),
        date(p.endDate),
        translatedText(p.status),
      ]),
    },
    {
      title: 'Inventario',
      headers: ['Código', 'Producto', 'Categoría', 'Cantidad', 'Mínimo', 'Costo'],
      rows: reportData.inventory.map((i) => [
        text(i.code),
        text(i.name),
        translatedText(i.category),
        `${text(i.quantity)} ${text(i.unit, '')}`,
        text(i.minimumStock),
        money(i.unitCost),
      ]),
    },
    {
      title: 'Finanzas',
      headers: ['Fecha', 'Tipo', 'Categoría', 'Monto', 'Descripción'],
      rows: reportData.finances.map((f) => [
        date(f.transactionDate),
        translatedText(f.type),
        translatedText(f.category),
        money(f.amount, text(f.currency, 'BOB')),
        text(f.description),
      ]),
    },
  ];
  const income = reportData.finances
    .filter((row) => row.type === 'INCOME')
    .reduce((sum, row) => sum + num(row.amount), 0);
  const expenses = reportData.finances
    .filter((row) => row.type === 'EXPENSE')
    .reduce((sum, row) => sum + num(row.amount), 0);
  const previousIncome = data.finances
    .filter((row) => row.type === 'INCOME' && inPreviousRange(row.transactionDate))
    .reduce((sum, row) => sum + num(row.amount), 0);
  const previousExpenses = data.finances
    .filter((row) => row.type === 'EXPENSE' && inPreviousRange(row.transactionDate))
    .reduce((sum, row) => sum + num(row.amount), 0);
  const sexGroups = ['FEMALE', 'MALE'].map((key) => ({
    label: key === 'FEMALE' ? 'Hembras' : 'Machos',
    value: reportData.animals.filter((animal) => animal.sex === key).length,
  }));
  const averageWeight = reportData.weights.length
    ? reportData.weights.reduce((sum, row) => sum + num(row.weight), 0) / reportData.weights.length
    : 0;
  const reportVisuals: Array<{
    module: string;
    title: string;
    kind?: 'bar' | 'donut';
    data: ReportDatum[];
    money?: boolean;
  }> = [
    { module: 'Ganado', title: 'Ganado por sexo', kind: 'donut', data: sexGroups },
    {
      module: 'Ganado',
      title: 'Ganado por raza',
      kind: 'donut',
      data: groupReportRows(reportData.animals, 'breed'),
    },
    {
      module: 'Zonas',
      title: 'Animales por zona',
      data: groupReportRows(reportData.animals, 'zone', 'Sin zona'),
    },
    {
      module: 'Movimientos',
      title: 'Movimientos por motivo',
      kind: 'donut',
      data: groupReportRows(reportData.movements, 'reason'),
    },
    {
      module: 'Pesajes',
      title: 'Pesajes por rango (kg)',
      data: [
        {
          label: 'Menos de 200',
          value: reportData.weights.filter((row) => num(row.weight) < 200).length,
        },
        {
          label: '200 a 399',
          value: reportData.weights.filter((row) => num(row.weight) >= 200 && num(row.weight) < 400)
            .length,
        },
        {
          label: '400 a 599',
          value: reportData.weights.filter((row) => num(row.weight) >= 400 && num(row.weight) < 600)
            .length,
        },
        {
          label: '600 o más',
          value: reportData.weights.filter((row) => num(row.weight) >= 600).length,
        },
      ],
    },
    {
      module: 'Vacunaciones',
      title: 'Vacunas más aplicadas',
      kind: 'donut',
      data: groupReportRows(reportData.vaccinations, 'vaccine'),
    },
    {
      module: 'Tratamientos',
      title: 'Tratamientos por estado',
      data: groupReportRows(reportData.treatments, 'status'),
    },
    {
      module: 'Tratamientos',
      title: 'Tratamientos más aplicados',
      kind: 'donut',
      data: groupReportRows(reportData.treatments, 'name'),
    },
    {
      module: 'Alimentación',
      title: 'Planes por estado',
      data: groupReportRows(reportData.feedingPlans, 'status'),
    },
    {
      module: 'Inventario',
      title: 'Cantidad disponible por producto',
      data: reportData.inventory
        .map((row) => ({ label: text(row.name, text(row.code)), value: num(row.quantity) }))
        .sort((a, b) => b.value - a.value),
    },
    {
      module: 'Finanzas',
      title: 'Ingresos y gastos',
      data: [
        { label: 'Ingresos', value: income },
        { label: 'Gastos', value: expenses },
      ],
      money: true,
    },
  ];
  const chartsForSection = (sectionTitle: string) => {
    const moduleName = sectionTitle === 'Zonas y corrales' ? 'Zonas' : sectionTitle;
    return reportVisuals.filter((visual) => visual.module === moduleName);
  };
  const downloadExcel = async () => {
    const XLSX = await import('xlsx');
    const book = XLSX.utils.book_new();
    sections.forEach((section) => {
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.aoa_to_sheet([section.headers, ...section.rows]),
        section.title.slice(0, 31),
      );
    });
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Indicador', 'Valor'],
        ...sexGroups.map((group) => [group.label, group.value]),
        ['Ingresos', income],
        ['Gastos', expenses],
        ['Peso promedio', averageWeight],
      ]),
      'Datos de gráficos',
    );
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Módulo', 'Gráfico', 'Categoría', 'Valor'],
        ...reportVisuals.flatMap((visual) =>
          visual.data.map((item) => [visual.module, visual.title, item.label, item.value]),
        ),
      ]),
      'Distribuciones',
    );
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Indicador', 'Periodo seleccionado', 'Periodo anterior', 'Diferencia'],
        ['Ingresos', income, previousIncome, income - previousIncome],
        ['Gastos', expenses, previousExpenses, expenses - previousExpenses],
        [
          'Pesajes',
          reportData.weights.length,
          data.weights.filter((row) => inPreviousRange(row.weighingDate)).length,
          reportData.weights.length -
            data.weights.filter((row) => inPreviousRange(row.weighingDate)).length,
        ],
        [
          'Vacunaciones',
          reportData.vaccinations.length,
          data.vaccinations.filter((row) => inPreviousRange(row.applicationDate)).length,
          reportData.vaccinations.length -
            data.vaccinations.filter((row) => inPreviousRange(row.applicationDate)).length,
        ],
      ]),
      'Comparación de periodos',
    );
    XLSX.writeFile(book, `reporte-${startDate}-${endDate}.xlsx`);
  };
  const ranch = text(data.context?.ranchName, 'Rancho');
  return (
    <>
      <Card className={styles.reportFilters}>
        <div>
          <h2>Periodo del reporte</h2>
          <p className={styles.muted}>Los registros y comparaciones usan este intervalo.</p>
        </div>
        <label>
          Fecha inicial
          <input
            type="date"
            value={startDate}
            max={endDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label>
          Fecha final
          <input
            type="date"
            value={endDate}
            min={startDate}
            max={todayLocal()}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>
      </Card>
      <div className={styles.reportCharts}>
        {reportVisuals.map((visual) => (
          <ReportVisual
            key={visual.title}
            title={visual.title}
            data={visual.data}
            kind={visual.kind}
            valueLabel={visual.money ? (value) => money(value) : undefined}
          />
        ))}
        <Card>
          <h2>Comparación con el periodo anterior</h2>
          <div className={styles.comparisonGrid}>
            <span>
              Ingresos<strong>{money(income - previousIncome)}</strong>
            </span>
            <span>
              Gastos<strong>{money(expenses - previousExpenses)}</strong>
            </span>
            <span>
              Pesajes
              <strong>
                {reportData.weights.length -
                  data.weights.filter((row) => inPreviousRange(row.weighingDate)).length}
              </strong>
            </span>
            <span>
              Vacunaciones
              <strong>
                {reportData.vaccinations.length -
                  data.vaccinations.filter((row) => inPreviousRange(row.applicationDate)).length}
              </strong>
            </span>
          </div>
          <p className={styles.muted}>
            Los valores muestran la diferencia respecto de un intervalo anterior de la misma
            duración.
          </p>
        </Card>
      </div>
      <div className={styles.reportHeader}>
        <p>
          Reporte del {date(`${startDate}T12:00:00`)} al {date(`${endDate}T12:00:00`)}.
        </p>
        <div className={styles.reportActions}>
          <button
            type="button"
            onClick={() =>
              printReport('Reporte general del rancho', ranch, sections, reportVisuals)
            }
          >
            <FileDown size={18} />
            Vista previa
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={() =>
              void downloadReport('Reporte general del rancho', ranch, sections, reportVisuals)
            }
          >
            <Download size={18} />
            Descargar PDF
          </button>
          <button type="button" onClick={() => void downloadExcel()}>
            <Download size={18} />
            Descargar Excel
          </button>
        </div>
      </div>
      <div className={styles.reportGrid}>
        {sections.map((section) => (
          <Card key={section.title}>
            <ClipboardList />
            <h2>{section.title}</h2>
            <p>{section.rows.length} registro(s) disponibles</p>
            <div className={styles.reportActions}>
              <button
                type="button"
                onClick={() =>
                  printReport(
                    `Reporte de ${section.title}`,
                    ranch,
                    [section],
                    chartsForSection(section.title),
                  )
                }
              >
                <FileDown size={17} />
                Vista previa
              </button>
              <button
                type="button"
                onClick={() =>
                  void downloadReport(
                    `Reporte de ${section.title}`,
                    ranch,
                    [section],
                    chartsForSection(section.title),
                  )
                }
              >
                <Download size={17} />
                Descargar PDF
              </button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
