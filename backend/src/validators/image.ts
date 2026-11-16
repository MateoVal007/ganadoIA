/**
 * Validación de imágenes enviadas como data URL (`data:image/<tipo>;base64,<datos>`).
 *
 * No basta con la etiqueta: un archivo malicioso (ejecutable, zip, script, el archivo de prueba
 * EICAR…) puede disfrazarse de `image/png`. Por eso se decodifica el contenido y se comprueba la
 * firma real del formato. Un SVG queda fuera porque puede incluir scripts.
 */
const DATA_URL = /^data:image\/(png|jpe?g|webp|gif|heic|heif|avif|bmp);base64,/i;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const ascii = (bytes: Buffer, start: number, end: number) =>
  bytes.subarray(start, end).toString('latin1');

const ISO_BRANDS: Record<string, string[]> = {
  heic: ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'],
  heif: ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'],
  avif: ['avif', 'avis', 'mif1', 'msf1'],
};

/** Comprueba que la cabecera corresponde de verdad al formato declarado. */
const signatureMatches = (type: string, bytes: Buffer) => {
  switch (type) {
    case 'png':
      return bytes
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'jpg':
    case 'jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'gif':
      return ['GIF87a', 'GIF89a'].includes(ascii(bytes, 0, 6));
    case 'webp':
      return ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP';
    case 'bmp':
      return ascii(bytes, 0, 2) === 'BM';
    case 'heic':
    case 'heif':
    case 'avif':
      return (
        ascii(bytes, 4, 8) === 'ftyp' && (ISO_BRANDS[type] ?? []).includes(ascii(bytes, 8, 12))
      );
    default:
      return false;
  }
};

const IMAGE_TYPES = ['png', 'jpeg', 'gif', 'webp', 'bmp', 'heic', 'avif'];

/** Un zip escondido al final de una imagen deja su registro de cierre ("PK\x05\x06") cerca del final. */
const hasHiddenZip = (bytes: Buffer) =>
  bytes
    .subarray(Math.max(0, bytes.length - 65_557))
    .includes(Buffer.from([0x50, 0x4b, 0x05, 0x06]));

export const isRasterImage = (value: string) => {
  const match = DATA_URL.exec(value);
  if (!match) return false;
  const payload = value.slice(match[0].length);
  if (!payload || !BASE64.test(payload)) return false;
  const bytes = Buffer.from(payload, 'base64');
  // Basta con que el contenido sea una imagen real de algún formato permitido: el celular a veces
  // etiqueta como JPEG una foto que es PNG, y eso no debe impedir guardarla.
  const realImage = IMAGE_TYPES.some((type) => signatureMatches(type, bytes));
  return realImage && !hasHiddenZip(bytes);
};
