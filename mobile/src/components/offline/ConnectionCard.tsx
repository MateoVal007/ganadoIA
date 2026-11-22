import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Network from 'expo-network';
import { AlertTriangle, CloudUpload, Wifi, WifiOff } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { useOffline } from '../../controllers/offline.controller';
import { goOffline, synchronize } from '../../controllers/offline.controller';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../ui/AppAlert';

const timeAgo = (value: number | null) => {
  if (!value) return 'sin datos guardados';
  const minutes = Math.round((Date.now() - value) / 60000);
  if (minutes < 1) return 'datos de hace un momento';
  if (minutes < 60) return `datos de hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `datos de hace ${hours} h`;
  return `datos del ${new Date(value).toLocaleDateString('es')}`;
};

/** Tarjeta del menú lateral para cambiar entre el modo en línea y el modo sin conexión. */
export function ConnectionCard({ ranchIds }: { ranchIds: number[] }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token } = useAuth();
  const { mode, pending, failed, lastSyncAt, sync } = useOffline();
  const offline = mode === 'offline';
  const busy = Boolean(sync && ['checking', 'upload', 'refresh'].includes(sync.phase));
  const Icon = offline ? WifiOff : Wifi;

  const toggle = () => {
    if (!token || busy) return;
    void (offline ? synchronize(token, ranchIds) : goOffline(token, ranchIds));
  };

  return (
    <View style={[styles.card, offline && styles.cardOffline]}>
      <View style={styles.header}>
        <View style={[styles.icon, offline && styles.iconOffline]}>
          <Icon size={17} color={offline ? colors.amberText : colors.green700} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.title}>{offline ? 'Modo sin conexión' : 'En línea'}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {offline
              ? `${pending} cambio${pending === 1 ? '' : 's'} por subir · ${timeAgo(lastSyncAt)}`
              : 'Los cambios se guardan en el servidor'}
          </Text>
        </View>
      </View>
      {failed > 0 ? (
        <View style={styles.warning}>
          <AlertTriangle size={14} color={colors.danger} />
          <Text style={styles.warningText}>
            {failed} cambio{failed === 1 ? '' : 's'} rechazado{failed === 1 ? '' : 's'} por el
            servidor
          </Text>
        </View>
      ) : null}
      <Pressable
        onPress={toggle}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ busy }}
        style={({ pressed }) => [
          styles.action,
          offline && styles.actionPrimary,
          pressed && { transform: [{ scale: 0.98 }] },
          busy && { opacity: 0.6 },
        ]}
      >
        {offline ? (
          <CloudUpload size={16} color={colors.onPrimary} />
        ) : (
          <WifiOff size={16} color={colors.text} />
        )}
        <Text style={[styles.actionText, offline && styles.actionTextPrimary]}>
          {offline
            ? pending
              ? `Sincronizar y subir ${pending}`
              : 'Volver al modo en línea'
            : 'Trabajar sin conexión'}
        </Text>
      </Pressable>
      {offline && pending > 0 ? (
        <Text style={styles.syncHint}>
          Al sincronizar, los cambios aceptados se eliminan de la cola local. La última copia de
          lectura se conserva para poder volver a trabajar sin conexión.
        </Text>
      ) : null}
    </View>
  );
}

/** Indicador de la cabecera mientras se trabaja sin conexión. */
export function ConnectionPill({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { mode, pending, failed } = useOffline();
  if (mode === 'online' && !failed) return null;
  const offline = mode === 'offline';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        offline ? `Modo sin conexión, ${pending} cambios por subir` : 'Hay cambios rechazados'
      }
      style={[styles.pill, !offline && styles.pillError]}
    >
      {offline ? (
        <WifiOff size={14} color="#8a5a00" />
      ) : (
        <AlertTriangle size={14} color={colors.danger} />
      )}
      <Text style={[styles.pillText, !offline && { color: colors.danger }]}>
        {offline ? (pending ? `Sin conexión · ${pending}` : 'Sin conexión') : `${failed} con error`}
      </Text>
    </Pressable>
  );
}

/** Cuando la señal regresa durante el trabajo offline, ofrece subir la cola al servidor. */
export function OfflineReconnectPrompt({ ranchIds }: { ranchIds: number[] }) {
  const { token } = useAuth();
  const { mode, pending } = useOffline();
  const wasDisconnected = useRef(false);
  const promptOpen = useRef(false);
  const switchingOffline = useRef(false);
  const ranchKey = ranchIds.join(',');

  useEffect(() => {
    if (!token) {
      wasDisconnected.current = false;
      promptOpen.current = false;
      return;
    }
    const subscription = Network.addNetworkStateListener((network) => {
      const connected = network.isConnected === true && network.isInternetReachable !== false;
      if (!connected) {
        wasDisconnected.current = true;
        if (mode === 'online' && !switchingOffline.current) {
          switchingOffline.current = true;
          void goOffline(token, ranchIds).finally(() => {
            switchingOffline.current = false;
          });
        }
        return;
      }
      if (mode !== 'offline' || !wasDisconnected.current || !pending || promptOpen.current) return;
      wasDisconnected.current = false;
      promptOpen.current = true;
      Alert.alert(
        'Conexión recuperada',
        `Tienes ${pending} cambio${pending === 1 ? '' : 's'} guardado${pending === 1 ? '' : 's'} en el teléfono. ¿Deseas sincronizar ahora?`,
        [
          {
            text: 'Después',
            style: 'cancel',
            onPress: () => {
              promptOpen.current = false;
            },
          },
          {
            text: 'Sincronizar',
            onPress: () => {
              promptOpen.current = false;
              void synchronize(token, ranchIds);
            },
          },
        ],
      );
    });
    return () => subscription.remove();
    // ranchKey estabiliza la lista de ranchos para no reinstalar el listener por cada render.
  }, [mode, pending, token, ranchKey]);

  return null;
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    card: {
      gap: spacing.s3,
      marginHorizontal: spacing.s3,
      marginBottom: spacing.s4,
      padding: spacing.s3,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    cardOffline: { borderColor: colors.amberBorder, backgroundColor: colors.amberSurface },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
    icon: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      backgroundColor: colors.green50,
    },
    iconOffline: { backgroundColor: colors.amberSoft },
    flex: { flex: 1 },
    title: { fontSize: 14, fontWeight: '700', color: colors.text },
    meta: { fontSize: 12, color: colors.muted },
    warning: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    warningText: { flex: 1, fontSize: 12, color: colors.danger },
    action: {
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.s2,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    actionPrimary: { borderColor: colors.primary, backgroundColor: colors.primary },
    actionText: { fontSize: 14, fontWeight: '600', color: colors.text },
    actionTextPrimary: { color: colors.onPrimary },
    syncHint: { fontSize: 11, lineHeight: 16, color: colors.muted },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginRight: spacing.s3,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 99,
      backgroundColor: colors.amberSoft,
    },
    pillError: { backgroundColor: colors.dangerSoft },
    pillText: { fontSize: 12, fontWeight: '700', color: colors.amberText },
  });
