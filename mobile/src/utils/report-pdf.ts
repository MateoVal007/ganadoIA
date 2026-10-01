import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

export type ReportSection = { title: string; headers: string[]; rows: string[][] };

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function buildReportHtml(title: string, ranch: string, sections: ReportSection[]) {
  const content = sections
    .map(
      (section) => `
        <section>
          <h2>${escapeHtml(section.title)}</h2>
          <p class="count">${section.rows.length} registro(s)</p>
          <table>
            <thead><tr>${section.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
            <tbody>
              ${
                section.rows.length
                  ? section.rows
                      .map(
                        (row) =>
                          `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`,
                      )
                      .join('')
                  : `<tr><td colspan="${section.headers.length}">Sin registros disponibles</td></tr>`
              }
            </tbody>
          </table>
        </section>`,
    )
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    body{font-family:Arial,sans-serif;color:#17352c;padding:16px}
    h1{font-size:20px;margin-bottom:4px}
    .meta{color:#6a625b;font-size:11px;margin-bottom:16px}
    h2{color:#14683f;font-size:14px;margin:18px 0 2px}
    .count{color:#6a625b;font-size:10px;margin:0 0 6px}
    table{border-collapse:collapse;width:100%;margin-bottom:10px}
    th,td{border:1px solid #ddd6cd;padding:6px 8px;font-size:10px;text-align:left}
    th{background:#f3f6f4;text-transform:uppercase}
  </style></head><body>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">${escapeHtml(ranch)} · Generado ${escapeHtml(new Date().toLocaleString('es-BO'))}</div>
    ${content}
  </body></html>`;
}

export async function previewReport(title: string, ranch: string, sections: ReportSection[]) {
  const html = buildReportHtml(title, ranch, sections);
  await Print.printAsync({ html });
}

export async function downloadReport(title: string, ranch: string, sections: ReportSection[]) {
  const html = buildReportHtml(title, ranch, sections);
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('No se pudo generar el PDF.');
  const filename = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const destination = `${FileSystem.documentDirectory}${filename || 'reporte'}.pdf`;
  await FileSystem.writeAsStringAsync(destination, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(destination, { mimeType: 'application/pdf', dialogTitle: title });
  }
}
