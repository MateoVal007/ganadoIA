import { Linking } from 'react-native';
import { Alert } from '../components/ui/AppAlert';

/** Dirección pública del panel web de GanadoIA. */
export const webUrl = (
  process.env.EXPO_PUBLIC_WEB_URL ?? 'https://ganadoia-web.onrender.com'
).replace(/\/$/, '');

/**
 * Pagos, cambios de plan y cancelaciones se hacen solo en la web: la app únicamente abre la
 * página correspondiente en el navegador del teléfono.
 */
export async function openWeb(path: string) {
  try {
    await Linking.openURL(`${webUrl}${path}`);
  } catch {
    Alert.alert('No se pudo abrir la web', `Ingresa desde tu navegador a ${webUrl}${path}`);
  }
}
