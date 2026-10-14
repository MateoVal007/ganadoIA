import { useState } from 'react';
import { Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { DateField } from './DateField';

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  minDate?: string;
  maxDate?: string;
};

// Campo con etiqueta visible, borde verde al enfocarse y error debajo del propio campo.
export function TextField({
  label,
  error,
  hint,
  style,
  onFocus,
  onBlur,
  minDate,
  maxDate,
  ...props
}: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  if (/AAAA-MM-DD|^(Desde|Hasta)\b/.test(label)) {
    return (
      <DateField
        label={label}
        value={String(props.value ?? '')}
        onChange={(value) => props.onChangeText?.(value)}
        disabled={props.editable === false}
        placeholder={props.placeholder}
        minDate={minDate}
        maxDate={
          maxDate ??
          (/nacimiento|Fecha y hora|aplicación/i.test(label)
            ? new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
                .toISOString()
                .slice(0, 10)
            : undefined)
        }
      />
    );
  }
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

export const makeFieldStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    input: {
      minHeight: 48,
      paddingHorizontal: spacing.s3 + 2,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.md,
      backgroundColor: colors.inputBg,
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

const makeStyles = (theme: AppTheme) => {
  const { colors } = theme;
  const field = makeFieldStyles(theme);
  return StyleSheet.create({
    wrap: { gap: 6 },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    input: field.input,
    multiline: { minHeight: 104, paddingTop: 12, textAlignVertical: 'top' },
    focused: field.focused,
    inputError: { borderColor: colors.danger },
    readOnly: { backgroundColor: colors.surfaceMuted, color: colors.muted },
    error: { fontSize: 13, color: colors.danger },
    hint: { fontSize: 13, color: colors.muted },
  });
};
