import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

export type ReportSection = { title: string; headers: string[]; rows: string[][]; chart?: boolean };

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
      (section) => section.chart ? (() => {
        const values = section.rows.map((row) => Number(String(row[1] ?? '').replace(/[^0-9,.-]/g, '').replaceAll('.', '').replace(',', '.')) || 0);
        const peak = Math.max(1, ...values);
        return `<section><h2>${escapeHtml(section.title)}</h2><div class="bars">${section.rows.length ? section.rows.map((row, index) => `<div><span>${escapeHtml(row[0] ?? '')}</span><i style="width:${((values[index] ?? 0) / peak) * 100}%"></i><b>${escapeHtml(row[1] ?? '')}</b></div>`).join('') : '<p class="count">Sin datos para el periodo seleccionado.</p>'}</div><div class="axis"><span>Categoría</span><span>Valor</span></div></section>`;
      })() : `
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
    .bars div{display:grid;grid-template-columns:90px 1fr 24px;gap:6px;align-items:center;margin:6px 0}
    .bars i{height:11px;background:#188754;border-radius:99px}.axis{display:flex;justify-content:space-between;color:#6a625b;font-size:9px;font-weight:bold}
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

const FOLDER_KEY = 'ganadoia-reports-folder';

export type DownloadResult = 'saved' | 'shared' | 'cancelled';

/** Olvida la carpeta elegida: la próxima descarga volverá a preguntar dónde guardar. */
export async function resetReportFolder() {
  await AsyncStorage.removeItem(FOLDER_KEY);
}

// Android: guarda el archivo directamente en una carpeta que el usuario elige una sola vez.
async function saveToFolder(
  name: string,
  base64: string,
  mimeType = 'application/pdf',
): Promise<DownloadResult> {
  const { StorageAccessFramework: saf } = FileSystem;
  const write = async (folder: string) => {
    const file = await saf.createFileAsync(folder, name, mimeType);
    await FileSystem.writeAsStringAsync(file, base64, { encoding: FileSystem.EncodingType.Base64 });
  };
  const remembered = await AsyncStorage.getItem(FOLDER_KEY);
  if (remembered) {
    try {
      await write(remembered);
      return 'saved';
    } catch {
      // La carpeta ya no existe o se revocó el permiso: se pide otra.
      await resetReportFolder();
    }
  }
  const permission = await saf.requestDirectoryPermissionsAsync();
  if (!permission.granted) return 'cancelled';
  await AsyncStorage.setItem(FOLDER_KEY, permission.directoryUri);
  await write(permission.directoryUri);
  return 'saved';
}

/** Guarda cualquier archivo generado en el teléfono (Android: carpeta elegida; iOS: compartir). */
export async function saveGeneratedFile(
  filename: string,
  extension: string,
  base64: string,
  mimeType: string,
): Promise<DownloadResult> {
  if (Platform.OS === 'android') return saveToFolder(filename, base64, mimeType);
  const destination = `${FileSystem.documentDirectory}${filename}.${extension}`;
  await FileSystem.writeAsStringAsync(destination, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!(await Sharing.isAvailableAsync())) return 'cancelled';
  await Sharing.shareAsync(destination, { mimeType, dialogTitle: filename });
  return 'shared';
}

export async function downloadReport(
  title: string,
  ranch: string,
  sections: ReportSection[],
): Promise<DownloadResult> {
  const html = buildReportHtml(title, ranch, sections);
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('No se pudo generar el PDF.');
  const filename =
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'reporte';
  if (Platform.OS === 'android') return saveToFolder(filename, base64);

  // iOS no tiene carpeta de descargas: ahí el menú de compartir es la forma de guardar el archivo.
  const destination = `${FileSystem.documentDirectory}${filename}.pdf`;
  await FileSystem.writeAsStringAsync(destination, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!(await Sharing.isAvailableAsync())) return 'cancelled';
  await Sharing.shareAsync(destination, { mimeType: 'application/pdf', dialogTitle: title });
  return 'shared';
}
