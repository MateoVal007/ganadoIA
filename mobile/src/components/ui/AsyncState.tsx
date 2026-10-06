import { ActivityIndicator, Text, View, StyleSheet } from 'react-native';
import { colors, spacing } from '../../theme/tokens';
import { Button } from './Button';

type Props = {
  status: 'loading' | 'empty' | 'error' | 'success' | 'no-permission';
  emptyMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  children?: React.ReactNode;
};

export function AsyncState({ status, emptyMessage, errorMessage, onRetry, children }: Props) {
  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.green600} size="large" />
      </View>
    );
  }
  if (status === 'empty') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sin registros</Text>
        <Text style={styles.muted}>{emptyMessage ?? 'Todavía no hay datos aquí.'}</Text>
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Ocurrió un error</Text>
        <Text style={styles.muted}>{errorMessage ?? 'No se pudo cargar la información.'}</Text>
        {onRetry && <Button label="Reintentar" onPress={onRetry} style={{ marginTop: spacing.s4 }} />}
      </View>
    );
  }
  if (status === 'no-permission') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sin permisos</Text>
        <Text style={styles.muted}>Tu rol no tiene acceso a esta sección.</Text>
      </View>
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.s6, gap: spacing.s2 },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  muted: { fontSize: 14, color: colors.muted, textAlign: 'center' },
});