import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import { checkCattleWorkbookFile, readCattleWorkbook } from '../../../shared/cattle-workbook';
import { validateBirthDate } from './birth-date';

const excelHeaders = [
  'Caravana',
  'Sexo',
  'Raza',
  'FechaNacimiento',
  'PesoInicial',
  'Zona',
  'ValorEstimado',
];

/** Igual que en la web: genera el .xlsx y abre el selector nativo para guardarlo o compartirlo. */
export async function saveCattleWorkbook(
  rows: Record<string, unknown>[],
  filename: string,
  includeCode: boolean,
) {
  const header = includeCode ? ['Código', ...excelHeaders] : excelHeaders;
  const sheet = XLSX.utils.json_to_sheet(rows, { header });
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
 * Lee la plantilla de ganado de Excel (la misma de la web: Caravana, Sexo, Raza,
 * FechaNacimiento, PesoInicial, Zona, ValorEstimado). Funciona sin conexión: el archivo se lee
 * en el teléfono y los animales se registran como cualquier otro alta.
 */
export async function pickCattleExcel(zones: Array<Record<string, unknown>>) {
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    copyToCacheDirectory: true,
  });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  if (asset.file) {
    checkCattleWorkbookFile(asset.name, asset.file.size);
    return readCattleWorkbook(
      asset.name,
      new Uint8Array(await asset.file.arrayBuffer()),
      zones,
      validateBirthDate,
    );
  }
  const file = new File(asset.uri);
  checkCattleWorkbookFile(asset.name, file.size);
  return readCattleWorkbook(asset.name, await file.bytes(), zones, validateBirthDate);
}
