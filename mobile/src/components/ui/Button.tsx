import { ActivityIndicator, Pressable, Text, StyleSheet, View, type PressableProps } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radius, shadow } from '../../theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Props = PressableProps & {
  label: string;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  size?: 'md' | 'sm';
};

const textColor: Record<Variant, string> = {
  primary: '#ffffff',
  secondary: colors.text,
  ghost: colors.green700,
  danger: '#ffffff',
};

// Jerarquía igual que en la web: primario sólido, secundario con borde, fantasma y peligro.
// Al presionar se reduce apenas (escala 0.98) para confirmar el toque.
export function Button({
  label,
  variant = 'primary',
  icon: Icon,
  loading = false,
  size = 'md',
  disabled,
  style,
  ...props
}: Props) {
  const inactive = Boolean(disabled) || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' && styles.small,
        styles[variant],
        pressed && !inactive && styles.pressed,
        pressed && !inactive && pressedTone[variant],
        inactive && styles.disabled,
        style as object,
      ]}
      {...props}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator size="small" color={textColor[variant]} />
        ) : (
          Icon && <Icon size={size === 'sm' ? 16 : 18} color={textColor[variant]} />
        )}
        <Text
          style={[styles.label, size === 'sm' && styles.smallLabel, { color: textColor[variant] }]}
          numberOfLines={2}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const pressedTone = StyleSheet.create({
  primary: { backgroundColor: colors.green800 },
  secondary: { backgroundColor: colors.green50 },
  ghost: { backgroundColor: colors.green50 },
  danger: { backgroundColor: colors.dangerHover },
});

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primary: { backgroundColor: colors.green700, ...shadow.sm },
  secondary: { backgroundColor: colors.surface, borderColor: colors.border },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: colors.danger, ...shadow.sm },
  pressed: { transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },
  label: { fontSize: 16, fontWeight: '600', letterSpacing: -0.1, flexShrink: 1, textAlign: 'center' },
  smallLabel: { fontSize: 14 },
});
