import { Text, View, StyleSheet } from 'react-native';
import { CheckCircle2, XCircle } from 'lucide-react-native';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

// Aviso en línea: ícono, color y borde distinguen éxito de error (no solo el color).
export function Notice({ kind, message }: { kind: 'success' | 'error'; message: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const success = kind === 'success';
  const Icon = success ? CheckCircle2 : XCircle;
  return (
    <View
      style={[styles.box, success ? styles.success : styles.error]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon size={18} color={success ? colors.successText : colors.danger} />
      <Text style={[styles.text, { color: success ? colors.successText : colors.dangerText }]}>
        {message}
      </Text>
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    box: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.s2,
      padding: spacing.s3,
      borderWidth: 1,
      borderRadius: radius.md,
    },
    success: { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
    error: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
    text: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 20 },
  });
