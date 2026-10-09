import fs from 'node:fs/promises';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const source = 'C:/Users/johnn/Downloads/EJEMPLO DE QA PARA PROYECTO.xlsx';
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(source));
const summary = await workbook.inspect({
  kind: 'workbook,sheet,table',
  maxChars: 18000,
  tableMaxRows: 30,
  tableMaxCols: 16,
  tableMaxCellChars: 180,
});
console.log(summary.ndjson);
const sheets = await workbook.inspect({ kind: 'sheet', include: 'id,name', maxChars: 5000 });
console.log(sheets.ndjson);
const tables = await workbook.inspect({ kind: 'table', include: 'id,name,address', maxChars: 5000 });
console.log(tables.ndjson);
for (const sheet of workbook.worksheets.items) {
  const preview = await workbook.render({ sheetName: sheet.name, autoCrop: 'all', scale: 1.5, format: 'png' });
  await fs.writeFile(`preview-${sheet.name.replace(/[^a-z0-9]+/gi, '_')}.png`, new Uint8Array(await preview.arrayBuffer()));
}
