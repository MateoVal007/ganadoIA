import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AlertTriangle, CheckCircle2, CloudUpload, WifiOff } from 'lucide-react-native';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useOffline } from '../../services/offline/useOffline';
import { offlineStore } from '../../services/offline/store';
import { discardFailed, failedChanges, retryFailed } from '../../services/offline/sync';
import type { OutboxItem } from '../../services/offline/database';
import { radius, shadow, spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

const titles = {
  checking: 'Comprobando la conexión',
  upload: 'Subiendo tus cambios',
  refresh: 'Recuperando datos del servidor',
  done: 'Sincronización completa',
  error: 'No se pudo completar',
} as const;

/** Ventana de progreso de la sincronización: barra de carga, paso actual y cambios rechazados. */
export function SyncSheet({ ranchIds }: { ranchIds: number[] }) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token } = useAuth();
  const { sync, mode } = useOffline();
  const [failed, setFailed] = useState<OutboxItem[]>([]);
  const progress = useRef(new Animated.Value(0)).current;
  const busy = sync && ['checking', 'upload', 'refresh'].includes(sync.phase);
  // Cada cambio subido avanza la barra; recuperar los datos es el último tramo.
  const fraction = sync
    ? sync.phase === 'done'
      ? 1
      : Math.min(1, (sync.done + (sync.phase === 'refresh' ? 0.6 : 0)) / Math.max(sync.total, 1))
    : 0;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) =>
      Animated.timing(progress, {
        toValue: fraction,
        duration: reduced ? 0 : 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(),
    );
  }, [fraction, progress]);

  useEffect(() => {
    if (token && sync?.phase === 'done') void failedChanges(token).then(setFailed);
    if (!sync) setFailed([]);
  }, [sync, token]);

  if (!sync) return null;
  const close = () => offlineStore.setSync(null);
  const Icon =
    sync.phase === 'done'
      ? CheckCircle2
      : sync.phase === 'error'
        ? AlertTriangle
        : mode === 'offline'
          ? CloudUpload
          : WifiOff;
  const tone =
    sync.phase === 'error'
      ? colors.danger
      : sync.phase === 'done'
        ? colors.green700
        : colors.green700;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={busy ? undefined : close}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={[styles.icon, sync.phase === 'error' && styles.iconError]}>
            <Icon size={26} color={tone} />
          </View>
          <Text style={[typography.h1, styles.center]}>{titles[sync.phase]}</Text>
          {sync.label && busy ? <Text style={styles.label}>{sync.label}…</Text> : null}

          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
          >
            <Animated.View
              style={[
                styles.fill,
                sync.phase === 'error' && styles.fillError,
                {
                  width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                },
              ]}
            />
          </View>
          {busy && sync.phase === 'upload' ? (
            <Text style={styles.count}>
              {sync.done} de {sync.total - 1} cambios subidos
            </Text>
          ) : null}
          {sync.message ? <Text style={styles.message}>{sync.message}</Text> : null}

          {failed.length > 0 && sync.phase === 'done' ? (
            <ScrollView style={styles.failedList} contentContainerStyle={{ gap: spacing.s2 }}>
              {failed.map((item) => (
                <View key={item.id} style={styles.failed}>
                  <Text style={styles.failedTitle}>{item.label}</Text>
                  <Text style={styles.failedError}>{item.error}</Text>
                </View>
              ))}
            </ScrollView>
          ) : null}

          {!busy ? (
            <View style={styles.actions}>
              {failed.length > 0 && sync.phase === 'done' && token ? (
                <>
                  <Button
                    label="Reintentar"
                    variant="secondary"
                    onPress={() => void retryFailed(token, ranchIds)}
                  />
                  <Button
                    label="Descartar cambios rechazados"
                    variant="ghost"
                    onPress={async () => {
                      await discardFailed(token);
                      close();
                    }}
                  />
                </>
              ) : null}
              <Button label="Entendido" onPress={close} />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'center',
      padding: spacing.s5,
      backgroundColor: colors.overlay,
    },
    sheet: {
      width: '100%',
      maxWidth: 440,
      maxHeight: '86%',
      alignSelf: 'center',
      gap: spacing.s3,
      padding: spacing.s5,
      borderRadius: radius.xl,
      backgroundColor: colors.surface,
      ...shadow.lg,
    },
    icon: {
      alignSelf: 'center',
      width: 56,
      height: 56,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 28,
      backgroundColor: colors.green50,
    },
    iconError: { backgroundColor: colors.dangerSoft },
    center: { textAlign: 'center', fontSize: 22 },
    label: { textAlign: 'center', fontSize: 14, color: colors.muted },
    track: {
      height: 10,
      overflow: 'hidden',
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
    },
    fill: { height: '100%', borderRadius: 99, backgroundColor: colors.green600 },
    fillError: { backgroundColor: colors.danger },
    count: {
      textAlign: 'center',
      fontSize: 13,
      color: colors.muted,
      fontVariant: ['tabular-nums'],
    },
    message: { textAlign: 'center', fontSize: 14, lineHeight: 20, color: colors.text },
    failedList: { maxHeight: 200 },
    failed: {
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    failedTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
    failedError: { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.danger },
    actions: { gap: spacing.s2, marginTop: spacing.s1 },
  });
