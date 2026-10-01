import { Pressable, Text, StyleSheet, type PressableProps } from 'react-native';
import { colors, radius } from '../../theme/tokens';

type Props = PressableProps & { label: string; variant?: 'primary' | 'secondary' };

export function Button({ label, variant = 'primary', style, ...props }: Props) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.secondary,
        pressed && { opacity: 0.85 },
        style as object,
      ]}
      {...props}
    >
      <Text style={isPrimary ? styles.primaryText : styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primary: { backgroundColor: colors.green600 },
  secondary: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border },
  primaryText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  secondaryText: { color: colors.text, fontSize: 16, fontWeight: '700' },
});
