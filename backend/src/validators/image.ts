/**
 * Validación de imágenes enviadas como data URL (`data:image/<tipo>;base64,<datos>`).
 *
 * No basta con la etiqueta: un archivo malicioso (ejecutable, zip, script, el archivo de prueba
 * EICAR…) puede disfrazarse de `image/png`. Por eso se decodifica el contenido y se comprueba la
 * firma real del formato. Un SVG queda fuera porque puede incluir scripts.
 */
const DATA_URL = /^data:image\/(png|jpe?g|webp|gif|heic|heif|avif|bmp);base64,/i;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const ISO_BRANDS: Record<string, string[]> = {
  heic: ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'],
  heif: ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'],
  avif: ['avif', 'avis', 'mif1', 'msf1'],
};

/** Comprueba que la cabecera corresponde de verdad al formato declarado. */
const signatureMatches = (type: string, bytes: string) => {
  switch (type) {
    case 'png':
      return bytes.startsWith('\x89PNG\r\n\x1a\n');
    case 'jpg':
    case 'jpeg':
      return bytes.startsWith('\xff\xd8\xff');
    case 'gif':
      return ['GIF87a', 'GIF89a'].includes(bytes.slice(0, 6));
    case 'webp':
      return bytes.slice(0, 4) === 'RIFF' && bytes.slice(8, 12) === 'WEBP';
    case 'bmp':
      return bytes.slice(0, 2) === 'BM';
    case 'heic':
    case 'heif':
    case 'avif':
      return bytes.slice(4, 8) === 'ftyp' && (ISO_BRANDS[type] ?? []).includes(bytes.slice(8, 12));
    default:
      return false;
  }
};

const IMAGE_TYPES = ['png', 'jpeg', 'gif', 'webp', 'bmp', 'heic', 'avif'];

/** Un zip escondido al final de una imagen deja su registro de cierre ("PK\x05\x06") cerca del final. */
const hasHiddenZip = (bytes: string) => bytes.slice(-65_557).includes('PK\x05\x06');

export const isRasterImage = (value: string) => {
  const match = DATA_URL.exec(value);
  if (!match) return false;
  const payload = value.slice(match[0].length);
  if (!payload || !BASE64.test(payload)) return false;
  let bytes: string;
  try {
    bytes = atob(payload);
  } catch {
    return false;
  }
  // Basta con que el contenido sea una imagen real de algún formato permitido: el celular a veces
  // etiqueta como JPEG una foto que es PNG, y eso no debe impedir guardarla.
  const realImage = IMAGE_TYPES.some((type) => signatureMatches(type, bytes));
  return realImage && !hasHiddenZip(bytes);
};
