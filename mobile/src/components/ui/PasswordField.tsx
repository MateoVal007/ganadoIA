import { useState } from 'react';
import { Pressable, Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';

type Props = Omit<TextInputProps, 'secureTextEntry'> & { label: string; error?: string };

export function PasswordField({ label, error, style, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, error ? styles.inputError : null, style]}
          secureTextEntry={!visible}
          placeholderTextColor={colors.muted}
          {...props}
        />
        <Pressable onPress={() => setVisible((v) => !v)} style={styles.toggle} hitSlop={8}>
          <Text style={styles.toggleText}>{visible ? 'Ocultar' : 'Mostrar'}</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.s1 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  row: { justifyContent: 'center' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.s3,
    paddingRight: 72,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputError: { borderColor: '#b4232c' },
  toggle: { position: 'absolute', right: spacing.s3, minHeight: 48, justifyContent: 'center' },
  toggleText: { color: colors.green700, fontWeight: '700', fontSize: 13 },
  error: { fontSize: 13, color: '#b4232c' },
});