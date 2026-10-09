import fs from 'node:fs/promises';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const source = 'C:/Users/johnn/Downloads/EJEMPLO DE QA PARA PROYECTO.xlsx';
const output = 'EJEMPLO DE QA PARA PROYECTO - COMPLETADO.xlsx';
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(source));
const sheet = workbook.worksheets.getItem('Hoja1');
const d = (value) => new Date(`${value}T12:00:00`);

const records = [
  [d('2026-09-08'), '[9a3e8fd] El registro permitía datos duplicados y los formularios no mostraban correctamente varias validaciones.', 'Faltaba controlar duplicados en el servidor y presentar los errores de validación por campo.', 'Fervorace2006', d('2026-09-08'), d('2026-09-08'), 'OK'],
  [d('2026-09-08'), '[5bdf968] La confirmación del registro no guiaba correctamente al usuario al finalizar la creación de la cuenta.', 'El estado de confirmación y la navegación posterior no estaban coordinados en la interfaz.', 'Fervorace2006', d('2026-09-08'), d('2026-09-08'), 'OK'],
  [d('2026-09-10'), '[4e1df15] La sesión se perdía al cerrar y volver a abrir la aplicación web.', 'La autenticación dependía del almacenamiento de sesión del navegador y no de almacenamiento persistente.', 'Fervorace2006', d('2026-09-10'), d('2026-09-10'), 'OK'],
  [d('2026-09-11'), '[6978c21] Algunas cuentas existentes no mostraban las acciones disponibles para gestionar ganado.', 'Las cuentas heredadas no tenían aprovisionadas todas las relaciones de organización y rancho.', 'Fervorace2006', d('2026-09-11'), d('2026-09-11'), 'OK'],
  [d('2026-09-11'), '[f4b93e7] Los formularios veterinarios no cargaban todas las opciones necesarias.', 'Los catálogos requeridos por los campos de vacunación y tratamiento no se entregaban a la interfaz.', 'Fervorace2006', d('2026-09-11'), d('2026-09-11'), 'OK'],
  [d('2026-09-11'), '[77de3fa] Las fechas y horas de registros realizados por roles no se guardaban correctamente.', 'La conversión entre fecha local, ISO y formato MySQL era inconsistente.', 'Fervorace2006', d('2026-09-11'), d('2026-09-11'), 'OK'],
  [d('2026-09-12'), '[d082c49] Los formularios no admitían catálogos dinámicos ni varios tratamientos para un animal.', 'El modelo inicial manejaba opciones fijas y un único tratamiento por operación.', 'Fervorace2006', d('2026-09-12'), d('2026-09-12'), 'OK'],
  [d('2026-09-12'), '[9940b21] La edición de registros y perfiles no estaba disponible de forma consistente en las vistas de rol.', 'Faltaban endpoints de actualización, autoría de registros y formularios reutilizables.', 'Fervorace2006', d('2026-09-12'), d('2026-09-12'), 'OK'],
  [d('2026-09-13'), '[9da8fe9] Varias etiquetas y controles del panel del propietario eran poco legibles en modo oscuro.', 'Los colores tenían contraste insuficiente y faltaban reglas específicas para el tema oscuro.', 'Fervorace2006', d('2026-09-13'), d('2026-09-13'), 'OK'],
  [d('2026-09-14'), '[301f0ca] La configuración inicial del rancho tenía formularios incompletos.', 'El onboarding utilizaba una versión reducida de los campos disponibles en los módulos principales.', 'Fervorace2006', d('2026-09-14'), d('2026-09-14'), 'OK'],
  [d('2026-09-14'), '[6f20739] Había diferencias de persistencia, perfil y navegación entre las vistas de la plataforma.', 'Los flujos se habían implementado por separado y no compartían el mismo estado persistente.', 'Fervorace2006', d('2026-09-14'), d('2026-09-14'), 'OK'],
  [d('2026-09-24'), '[220fec5] La funcionalidad del sistema no estaba disponible de forma completa en la aplicación móvil.', 'Faltaban navegación, pantallas, servicios y componentes equivalentes a la plataforma web.', 'MateoVal007', d('2026-09-24'), d('2026-09-24'), 'OK'],
  [d('2026-10-01'), '[857e004] El chat IA no podía derivar correctamente consultas que requerían intervención de un responsable.', 'No existía el flujo completo de clasificación, conversación y derivación al usuario responsable.', 'alego12', d('2026-10-01'), d('2026-10-01'), 'OK'],
  [d('2026-10-05'), '[5ba7161] Varias pantallas web y móviles no se adaptaban correctamente a distintos tamaños.', 'La navegación y los componentes utilizaban dimensiones rígidas y estados de carga no unificados.', 'AITTON525', d('2026-10-05'), d('2026-10-05'), 'OK'],
  [d('2026-10-06'), '[796b740] Faltaba integrar facturación y planes de pago en el flujo de suscripción.', 'El sistema todavía no contaba con la integración completa de cobros y selección de planes.', 'Samir Limachi', d('2026-10-06'), d('2026-10-06'), 'OK'],
  [d('2026-10-06'), '[7351c52] El vencimiento de suscripciones, la prueba gratuita y la configuración de planes no tenían un flujo completo.', 'Faltaban estados de bloqueo, renovación, gestión administrativa y consistencia del país de la cuenta.', 'AITTON525', d('2026-10-06'), d('2026-10-06'), 'OK'],
  [d('2026-10-06'), '[4431975] La aplicación móvil no permitía continuar el trabajo de campo sin conexión ni sincronizarlo después.', 'No existían caché SQLite, cola local de cambios ni control transaccional de límites durante la sincronización.', 'AITTON525', d('2026-10-06'), d('2026-10-06'), 'OK'],
  [d('2026-10-06'), '[075ed42] Se detectaron irregularidades en chat de rancho, acceso a ranchos, sesión, veterinaria y sincronización móvil.', 'Había datos duplicados, selección de rancho no persistente y reglas incompletas de cierre y edición de registros veterinarios.', 'AITTON525', d('2026-10-06'), d('2026-10-06'), 'OK'],
];

sheet.getRange(`A2:G${records.length + 1}`).values = records;
sheet.getRange('A1:G1').values = [[
  'FECHA',
  'ISSUE-BUG ENCONTRADO / DESCRIPCIÓN',
  'CAUSAS',
  'DESARROLLADOR RESPONSABLE',
  'FECHA DE REMISIÓN',
  'FECHA FIX / DEVOLUCIÓN',
  'CORREGIDO',
]];
sheet.getRange(`A2:A${records.length + 1}`).format.numberFormat = 'yyyy-mm-dd';
sheet.getRange(`E2:F${records.length + 1}`).format.numberFormat = 'yyyy-mm-dd';
sheet.getRange(`A1:G${records.length + 1}`).format.verticalAlignment = 'center';
sheet.getRange('A1:G1').format.fill = '#1F4E78';
sheet.getRange('A1:G1').format.font = { bold: true, color: '#FFFFFF' };
sheet.getRange('A1:G1').format.wrapText = true;
sheet.getRange(`B2:D${records.length + 1}`).format.wrapText = true;
for (let row = 2; row <= records.length + 1; row += 1) {
  sheet.getRange(`A${row}:G${row}`).format.fill = row % 2 === 0 ? '#DDEBF7' : '#FFFFFF';
}
sheet.getRange(`G2:G${records.length + 1}`).format.font = { bold: true, color: '#006100' };
sheet.getRange(`A2:A${records.length + 1}`).format.columnWidth = 13;
sheet.getRange(`B2:B${records.length + 1}`).format.columnWidth = 52;
sheet.getRange(`C2:C${records.length + 1}`).format.columnWidth = 46;
sheet.getRange(`D2:D${records.length + 1}`).format.columnWidth = 25;
sheet.getRange(`E2:F${records.length + 1}`).format.columnWidth = 18;
sheet.getRange(`G2:G${records.length + 1}`).format.columnWidth = 12;
sheet.getRange(`A2:G${records.length + 1}`).format.autofitRows();
sheet.freezePanes.freezeRows(1);

await fs.mkdir('.', { recursive: true });
const exported = await SpreadsheetFile.exportXlsx(workbook);
await exported.save(output);

const check = await workbook.inspect({
  kind: 'table',
  range: `Hoja1!A1:G${records.length + 1}`,
  include: 'values,formulas',
  tableMaxRows: 25,
  tableMaxCols: 8,
  maxChars: 24000,
});
console.log(check.ndjson);
const errors = await workbook.inspect({
  kind: 'match',
  searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',
  options: { useRegex: true, maxResults: 300 },
  summary: 'final formula error scan',
});
console.log(errors.ndjson);
const preview = await workbook.render({ sheetName: 'Hoja1', range: `A1:G${records.length + 1}`, scale: 1.15, format: 'png' });
await fs.writeFile('preview-final.png', new Uint8Array(await preview.arrayBuffer()));
