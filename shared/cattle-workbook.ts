import { validateEarTag } from './ear-tag';
import { strFromU8, zipSync } from 'fflate';
import { Inflate } from 'pako';
import { read, utils } from 'xlsx';

const xlFileLimit = 2 * 1024 * 1024;
const expandedLimit = 8 * 1024 * 1024;
const maxParts = 32;
const maxRows = 1000;
const maxColumns = 16;
const invalid = 'El archivo está dañado o no es un libro .xlsx compatible.';
const unsafe =
  'El Excel debe contener solo datos: sin macros, fórmulas, enlaces ni objetos incrustados.';

const packagePart =
  /^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/(?:app|core|custom)\.xml|xl\/(?:_rels\/workbook\.xml\.rels|(?:workbook|styles|sharedStrings|metadata)\.xml|theme\/theme\d+\.xml|worksheets\/sheet\d+\.xml))$/;
const activeMarkup =
  /<!|<\?(?!xml\s)|<(?:[\w.-]+:)?(?:f|formula\d*|definedName|hyperlink|externalReference|externalLink|ddeLink|oleLink|oleObject|control|drawing|legacyDrawing|picture|script)(?=[\s/>])|\bTargetMode\s*=/i;

export function checkCattleWorkbookFile(name: string, size: number) {
  if (!/\.xlsx$/i.test(name))
    throw new Error('Usa un archivo .xlsx. Puedes descargar la plantilla de GanadoIA.');
  if (!Number.isSafeInteger(size) || size <= 0 || size > xlFileLimit)
    throw new Error('El archivo debe tener contenido y pesar como máximo 2 MB.');
}

function inflatePart(compressed: Uint8Array, size: number) {
  const output = new Uint8Array(size);
  const inflater = new Inflate({ raw: true, chunkSize: 32 * 1024 });
  let written = 0;
  let finished = false;
  inflater.onData = (chunk) => {
    const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    if (written + bytes.length > size) throw new Error(invalid);
    output.set(bytes, written);
    written += bytes.length;
  };
  inflater.onEnd = (status) => {
    finished = status === 0;
  };
  if (!inflater.push(compressed, true) || !finished || written !== size) throw new Error(invalid);
  return output;
}

function inspectWorkbook(bytes: Uint8Array) {
  if (bytes.length < 22) throw new Error(invalid);

  // Solo ZIP de un volumen, con directorio convencional y sin comentarios ni ZIP64.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  const count = view.getUint16(end + 10, true);
  const directory = view.getUint32(end + 16, true);
  if (
    view.getUint32(0, true) !== 0x04034b50 ||
    view.getUint32(end, true) !== 0x06054b50 ||
    view.getUint32(end + 4, true) !== 0 ||
    view.getUint16(end + 8, true) !== count ||
    view.getUint16(end + 20, true) !== 0 ||
    count === 0 ||
    count > maxParts ||
    directory + view.getUint32(end + 12, true) !== end ||
    (end >= 20 && view.getUint32(end - 20, true) === 0x07064b50)
  )
    throw new Error(invalid);

  let expanded = 0;
  let offset = directory;
  const parts = new Map<string, Uint8Array>();
  const spans: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw new Error(invalid);
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const nameSize = view.getUint16(offset + 28, true);
    const nameStart = offset + 46;
    const local = view.getUint32(offset + 42, true);
    const disk = view.getUint16(offset + 34, true);
    offset =
      nameStart + nameSize + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    expanded += size;
    if (
      offset > end ||
      disk !== 0 ||
      (flags & ~0x080e) !== 0 ||
      (method !== 0 && method !== 8) ||
      !size ||
      expanded > expandedLimit ||
      (method === 0 && compressedSize !== size) ||
      local + 30 + nameSize > directory ||
      view.getUint32(local, true) !== 0x04034b50 ||
      view.getUint16(local + 6, true) !== flags ||
      view.getUint16(local + 8, true) !== method ||
      view.getUint16(local + 26, true) !== nameSize
    )
      throw new Error(invalid);
    const name = strFromU8(bytes.subarray(nameStart, nameStart + nameSize));
    if (!packagePart.test(name)) throw new Error(unsafe);
    const localName = strFromU8(bytes.subarray(local + 30, local + 30 + nameSize));
    const start = local + 30 + nameSize + view.getUint16(local + 28, true);
    const finish = start + compressedSize;
    if (
      name !== localName ||
      parts.has(name) ||
      !compressedSize ||
      finish > directory ||
      spans.some((span) => local < span.end && finish > span.start)
    )
      throw new Error(invalid);
    spans.push({ start: local, end: finish });
    const payload = bytes.subarray(start, finish);
    parts.set(name, method === 0 ? payload : inflatePart(payload, size));
  }
  const files = Object.fromEntries(parts);
  if (
    offset !== end ||
    !files['[Content_Types].xml'] ||
    !files['_rels/.rels'] ||
    !files['xl/workbook.xml'] ||
    !files['xl/_rels/workbook.xml.rels']
  )
    throw new Error(invalid);

  for (const [name, data] of Object.entries(files)) {
    if (data.includes(0)) throw new Error(invalid);
    const xml = strFromU8(data);
    if (activeMarkup.test(xml)) throw new Error(unsafe);
    if (name === '[Content_Types].xml') {
      const overrides = [...xml.matchAll(/<(?:[\w.-]+:)?Override\b[^<>]*>/gi)];
      if (overrides.some(([tag]) => /macroEnabled|vbaProject|macroSheet/i.test(tag)))
        throw new Error(unsafe);
      if (
        !overrides.some(
          ([tag]) =>
            /PartName\s*=\s*["']\/xl\/workbook\.xml["']/i.test(tag) &&
            /ContentType\s*=\s*["']application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet\.main\+xml["']/i.test(
              tag,
            ),
        )
      )
        throw new Error(invalid);
    }
    if (name.endsWith('.rels')) {
      if (data.length > 64 * 1024) throw new Error(invalid);
      const base = name.startsWith('xl/') ? 'xl/' : '';
      for (const match of xml.matchAll(/<(?:[\w.-]+:)?Relationship\b[^<>]*>/gi)) {
        const target = /\sTarget\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(match[0]);
        const path = target?.[1] ?? target?.[2] ?? '';
        const resolved = path.startsWith('/') ? path.slice(1) : base + path;
        if (!parts.has(resolved)) throw new Error(unsafe);
      }
    }
  }
  // Entrega al lector un ZIP nuevo que contiene solamente las partes inspeccionadas.
  return zipSync(files, { level: 0 });
}

const columns = [
  'Caravana',
  'Sexo',
  'Raza',
  'FechaNacimiento',
  'PesoInicial',
  'Zona',
  'ValorEstimado',
];

export function readCattleWorkbook(
  name: string,
  bytes: Uint8Array,
  zones: Array<Record<string, unknown>>,
  validateBirthDate: (value: string) => string,
) {
  checkCattleWorkbookFile(name, bytes.length);
  const book = read(inspectWorkbook(bytes), {
    type: 'array',
    cellFormula: true,
    cellHTML: false,
    sheetRows: maxRows + 2,
  });
  const sheet = book.Sheets[book.SheetNames[0] ?? ''];
  if (!sheet || book.SheetNames.length !== 1)
    throw new Error('El archivo debe tener una sola hoja de ganado.');

  for (const reference of [sheet['!ref'], sheet['!fullref']]) {
    if (!reference) continue;
    if (!/^[A-Z]{1,3}[1-9]\d{0,6}(?::[A-Z]{1,3}[1-9]\d{0,6})?$/.test(reference))
      throw new Error('La hoja tiene un rango de celdas no válido.');
    const range = utils.decode_range(reference);
    if (range.e.r > maxRows || range.e.c >= maxColumns)
      throw new Error('Usa hasta 1.000 filas de animales y 16 columnas.');
  }

  for (const [address, cell] of Object.entries(sheet)) {
    if (address.startsWith('!')) continue;
    const position = utils.decode_cell(address);
    if (position.r > maxRows || position.c >= maxColumns)
      throw new Error('Usa hasta 1.000 filas de animales y 16 columnas.');
    if (cell.f !== undefined || cell.F !== undefined || cell.l !== undefined || cell.t === 'e')
      throw new Error('La hoja contiene fórmulas, enlaces o celdas con errores.');
  }

  const [header, ...rows] = utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
  });
  if (!header || !rows.length) throw new Error('La plantilla está vacía.');
  const fields = header.map((value) => String(value).trim());
  const populated = fields.filter(Boolean);
  if (
    ['Caravana', 'Sexo', 'Raza'].some((field) => !fields.includes(field)) ||
    new Set(populated).size !== populated.length
  )
    throw new Error('Usa la plantilla de ganado con encabezados únicos de Caravana, Sexo y Raza.');

  const tags = new Set<string>();
  const animals = rows.flatMap((row, index) => {
    if (row.every((cell) => cell === '')) return [];
    const rowNumber = index + 2;
    const value = (field: string) => {
      const cell = row[fields.indexOf(field)];
      return cell === undefined ? '' : String(cell).trim();
    };
    const number = (field: string, minimum: number, maximum: number) => {
      const raw = value(field);
      if (raw === '') return undefined;
      const parsed = Number(raw.replace(',', '.'));
      if (!/^\d+(?:[.,]\d+)?$/.test(raw) || parsed < minimum || parsed > maximum || Number(parsed.toFixed(2)) !== parsed)
        throw new Error(`Fila ${rowNumber}: revisa el valor de ${field}.`);
      return parsed;
    };
    const earTag = value('Caravana').toUpperCase();
    const error = validateEarTag(earTag);
    if (error || tags.has(earTag)) throw new Error(`Fila ${rowNumber}: ${error || 'La caravana está repetida.'}`);
    tags.add(earTag);
    const breed = value('Raza');
    const sex = value('Sexo').toLowerCase();
    if (
      !breed ||
      breed.length > 120 ||
      !['macho', 'hembra'].includes(sex) ||
      columns.some((field) => /[<>\p{C}]/u.test(value(field)))
    )
      throw new Error(
        `Fila ${rowNumber}: revisa los datos de Caravana, Sexo, Raza y demás campos.`,
      );

    const zoneName = value('Zona').toLowerCase();
    const zone = zoneName
      ? zones.find((item) => String(item.name ?? '').toLowerCase() === zoneName)
      : undefined;
    if (zoneName && !zone) throw new Error(`Fila ${rowNumber}: la zona no existe en el rancho.`);
    const birthDate = value('FechaNacimiento');
    const birthDateError = validateBirthDate(birthDate);
    if (birthDateError) throw new Error(`Fila ${rowNumber}: ${birthDateError} Usa AAAA-MM-DD.`);
    return [
      {
        earTag,
        sex: sex === 'macho' ? ('MALE' as const) : ('FEMALE' as const),
        breed,
        birthDate: birthDate || undefined,
        initialWeight: number('PesoInicial', 10, 2000),
        zoneId: zone ? Number(zone.id) : undefined,
        estimatedValue: number('ValorEstimado', 0, 9_999_999_999.99),
      },
    ];
  });
  if (!animals.length) throw new Error('La plantilla está vacía.');
  return animals;
}
