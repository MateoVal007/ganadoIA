import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import type { AnimalInput } from '../services/owner/owner.api';
import { validateBirthDate } from './birth-date';

const excelHeaders = [
  'Código',
  'Caravana',
  'Sexo',
  'Raza',
  'FechaNacimiento',
  'PesoInicial',
  'Zona',
  'ValorEstimado',
];

/** Igual que en la web: genera el .xlsx y abre el selector nativo para guardarlo o compartirlo. */
export async function saveCattleWorkbook(rows: Record<string, unknown>[], filename: string) {
  const sheet = XLSX.utils.json_to_sheet(rows, { header: excelHeaders });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Ganado');
  const base64 = XLSX.write(book, { type: 'base64', bookType: 'xlsx' }) as string;
  const destination = `${FileSystem.cacheDirectory}${filename}.xlsx`;
  await FileSystem.writeAsStringAsync(destination, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este dispositivo no permite guardar o compartir archivos.');
  }
  await Sharing.shareAsync(destination, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: `${filename}.xlsx`,
  });
  return 'shared' as const;
}

/**
 * Lee la plantilla de ganado de Excel (la misma de la web: Código, Caravana, Sexo, Raza,
 * FechaNacimiento, PesoInicial, Zona, ValorEstimado). Funciona sin conexión: el archivo se lee
 * en el teléfono y los animales se registran como cualquier otro alta.
 */
export async function pickCattleExcel(zones: Array<Record<string, unknown>>) {
  const picked = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ],
    copyToCacheDirectory: true,
  });
  if (picked.canceled || !picked.assets[0]) return null;
  const base64 = await FileSystem.readAsStringAsync(picked.assets[0].uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const book = XLSX.read(base64, { type: 'base64' });
  const sheet = book.Sheets[book.SheetNames[0] ?? ''];
  if (!sheet) throw new Error('El archivo no contiene una hoja válida.');
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (!rows.length) throw new Error('La plantilla está vacía.');
  const value = (row: Record<string, unknown>, key: string) => String(row[key] ?? '').trim();

  return rows.map((row, index): AnimalInput => {
    const code = value(row, 'Código');
    const earTag = value(row, 'Caravana');
    const breed = value(row, 'Raza');
    const sex = value(row, 'Sexo').toLowerCase();
    if (!code || !earTag || !breed || !['macho', 'hembra'].includes(sex))
      throw new Error(`Fila ${index + 2}: revisa Código, Caravana, Sexo y Raza.`);
    const zoneName = value(row, 'Zona').toLowerCase();
    const zone = zones.find((item) => String(item.name ?? '').toLowerCase() === zoneName);
    if (zoneName && !zone) throw new Error(`Fila ${index + 2}: la zona no existe en el rancho.`);
    // Sin conexión los animales se guardan en el teléfono: hay que frenarlos aquí, no al sincronizar.
    const birthDateError = validateBirthDate(value(row, 'FechaNacimiento'));
    if (birthDateError)
      throw new Error(`Fila ${index + 2}: ${birthDateError} Usa el formato AAAA-MM-DD.`);
    return {
      code,
      earTag,
      sex: sex === 'macho' ? 'MALE' : 'FEMALE',
      breed,
      birthDate: value(row, 'FechaNacimiento') || undefined,
      initialWeight: Number(row.PesoInicial) || undefined,
      zoneId: zone ? Number(zone.id) : undefined,
      estimatedValue: Number(row.ValorEstimado) || undefined,
    };
  });
}
