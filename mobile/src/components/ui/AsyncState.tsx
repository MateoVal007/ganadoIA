import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View, StyleSheet } from 'react-native';
import { AlertTriangle, Boxes, Lock } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { radius, spacing } from '../../theme/tokens';
import { Button } from './Button';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = {
  status: 'loading' | 'empty' | 'error' | 'success' | 'no-permission';
  emptyMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  children?: React.ReactNode;
};

// Esqueleto con la forma del contenido: métricas y filas, para que no salte el layout.
export function Skeleton() {
  const styles = useThemedStyles(makeStyles);
  const pulse = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 700,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0.55,
            duration: 700,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[styles.skeleton, { opacity: pulse }]}
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando información"
    >
      <View style={styles.skeletonRow}>
        {[0, 1].map((item) => (
          <View key={item} style={styles.skeletonTile}>
            <View style={[styles.bar, { width: '45%', height: 10 }]} />
            <View style={[styles.bar, { width: '35%', height: 24 }]} />
          </View>
        ))}
      </View>
      <View style={styles.skeletonCard}>
        <View style={[styles.bar, { width: '50%', height: 14 }]} />
        {[0, 1, 2, 3].map((row) => (
          <View key={row} style={[styles.bar, { height: 36 }]} />
        ))}
      </View>
    </Animated.View>
  );
}

function StateMessage({
  Icon,
  tone = 'neutral',
  title,
  message,
  children,
}: {
  Icon: LucideIcon;
  tone?: 'neutral' | 'danger';
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <View style={[styles.iconTile, tone === 'danger' && styles.iconTileDanger]}>
        <Icon size={22} color={tone === 'danger' ? colors.danger : colors.green600} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.muted}>{message}</Text>
      {children}
    </View>
  );
}

export function AsyncState({ status, emptyMessage, errorMessage, onRetry, children }: Props) {
  if (status === 'loading') return <Skeleton />;
  if (status === 'empty') {
    return (
      <StateMessage
        Icon={Boxes}
        title="Sin registros"
        message={emptyMessage ?? 'Todavía no hay datos aquí.'}
      />
    );
  }
  if (status === 'error') {
    return (
      <StateMessage
        Icon={AlertTriangle}
        tone="danger"
        title="Ocurrió un error"
        message={errorMessage ?? 'No se pudo cargar la información.'}
      >
        {onRetry && (
          <Button
            label="Reintentar"
            variant="secondary"
            size="sm"
            onPress={onRetry}
            style={{ marginTop: spacing.s3 }}
          />
        )}
      </StateMessage>
    );
  }
  if (status === 'no-permission') {
    return (
      <StateMessage
        Icon={Lock}
        title="Sin permisos"
        message="Tu rol no tiene acceso a esta sección."
      />
    );
  }
  return <>{children}</>;
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      minHeight: 240,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.s6,
      gap: spacing.s2,
    },
    iconTile: {
      width: 48,
      height: 48,
      marginBottom: spacing.s1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: colors.green50,
    },
    iconTileDanger: { backgroundColor: colors.dangerSoft },
    title: { fontSize: 17, fontWeight: '700', color: colors.text },
    muted: {
      maxWidth: 320,
      fontSize: 14,
      lineHeight: 20,
      color: colors.muted,
      textAlign: 'center',
    },
    skeleton: { gap: spacing.s3 },
    skeletonRow: { flexDirection: 'row', gap: spacing.s3 },
    skeletonTile: {
      flex: 1,
      minHeight: 104,
      justifyContent: 'space-between',
      padding: spacing.s4,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    skeletonCard: {
      gap: spacing.s3,
      padding: spacing.s4,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    bar: { width: '100%', borderRadius: 6, backgroundColor: colors.skeleton },
  });
