import { Text, View, StyleSheet } from 'react-native';
import { status, radius, spacing } from '../../theme/tokens';

export function Notice({ kind, message }: { kind: 'success' | 'error'; message: string }) {
  const tone = kind === 'success' ? status.success : status.danger;
  return (
    <View style={[styles.box, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.sm, padding: spacing.s3 },
  text: { fontSize: 14, fontWeight: '600' },
});
