import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load('C:/Users/johnn/Downloads/EJEMPLO DE QA PARA PROYECTO.xlsx'));
console.log(workbook.help('table collection get item and rows add', { include: 'index,examples,notes', maxChars: 5000 }).ndjson);
