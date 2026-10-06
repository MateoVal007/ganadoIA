import { View, StyleSheet, ViewProps } from 'react-native';
import { colors, radius, spacing, shadow } from '../../theme/tokens';

// Superficie base: borde fino, radio de 16 y sombra apenas perceptible, igual que la web.
export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s3,
    padding: spacing.s4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.sm,
  },
});
