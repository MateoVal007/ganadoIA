import { useState } from 'react';
import { Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';

type Props = TextInputProps & { label: string; error?: string; hint?: string };

// Campo con etiqueta visible, borde verde al enfocarse y error debajo del propio campo.
export function TextField({ label, error, hint, style, onFocus, onBlur, ...props }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          props.multiline && styles.multiline,
          focused && styles.focused,
          error ? styles.inputError : null,
          props.editable === false && styles.readOnly,
          style,
        ]}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.green600}
        cursorColor={colors.green700}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        {...props}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export const fieldStyles = StyleSheet.create({
  input: {
    minHeight: 48,
    paddingHorizontal: spacing.s3 + 2,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  focused: {
    borderColor: colors.green600,
    shadowColor: colors.green600,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
});

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  input: fieldStyles.input,
  multiline: { minHeight: 104, paddingTop: 12, textAlignVertical: 'top' },
  focused: fieldStyles.focused,
  inputError: { borderColor: colors.danger },
  readOnly: { backgroundColor: colors.surfaceMuted, color: colors.muted },
  error: { fontSize: 13, color: colors.danger },
  hint: { fontSize: 13, color: colors.muted },
});
