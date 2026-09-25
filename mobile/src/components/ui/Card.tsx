import { View, StyleSheet, ViewProps } from 'react-native';
import { colors, radius, spacing, shadow } from '../../theme/tokens';

export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s4,
    ...shadow.sm,
  },
});