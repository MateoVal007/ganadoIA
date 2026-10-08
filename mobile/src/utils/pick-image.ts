import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

type PickedAsset = ImagePicker.ImagePickerAsset;

// Android a veces no devuelve el base64 (sobre todo al recortar): se lee del archivo.
async function toDataUrl(asset: PickedAsset) {
  const base64 =
    asset.base64 ??
    (await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 }));
  return `data:${asset.mimeType ?? 'image/jpeg'};base64,${base64}`;
}

export type PickResult = { dataUrl: string } | { error: string } | null;

/** Abre la galería y devuelve la foto como data URL. `null` si se cancela. */
export async function pickImage(options: { square?: boolean } = {}): Promise<PickResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { error: 'Necesitamos permiso para acceder a tus fotos.' };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    base64: true,
    quality: 0.6,
    ...(options.square ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}),
  });
  return resultToPick(result);
}

async function resultToPick(
  result: ImagePicker.ImagePickerResult | ImagePicker.ImagePickerErrorResult | null,
): Promise<PickResult> {
  if (!result || !('canceled' in result) || result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  try {
    return { dataUrl: await toDataUrl(asset) };
  } catch {
    return { error: 'No se pudo leer la foto. Intenta con otra imagen.' };
  }
}

/**
 * Si Android cerró la app mientras la galería estaba abierta, la foto elegida queda pendiente
 * y se recupera aquí al volver a abrir la pantalla.
 */
export async function recoverPendingImage(): Promise<PickResult> {
  try {
    return await resultToPick(await ImagePicker.getPendingResultAsync());
  } catch {
    return null;
  }
}
