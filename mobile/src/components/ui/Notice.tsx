import { Text, View, StyleSheet } from 'react-native';
import { CheckCircle2, XCircle } from 'lucide-react-native';
import { colors, radius, spacing } from '../../theme/tokens';

// Aviso en línea: ícono, color y borde distinguen éxito de error (no solo el color).
export function Notice({ kind, message }: { kind: 'success' | 'error'; message: string }) {
  const success = kind === 'success';
  const Icon = success ? CheckCircle2 : XCircle;
  return (
    <View
      style={[styles.box, success ? styles.success : styles.error]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon size={18} color={success ? '#116a3c' : colors.danger} />
      <Text style={[styles.text, { color: success ? '#155b41' : '#a2271f' }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s2,
    padding: spacing.s3,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  success: { backgroundColor: '#effaf3', borderColor: '#b9e2ca' },
  error: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
  text: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 20 },
});
