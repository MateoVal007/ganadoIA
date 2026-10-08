import { useState } from 'react';
import { Pressable, Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { radius, spacing } from '../../theme/tokens';
import { makeFieldStyles } from './TextField';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = Omit<TextInputProps, 'secureTextEntry'> & { label: string; error?: string };

export function PasswordField({ label, error, style, onFocus, onBlur, ...props }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const fieldStyles = useThemedStyles(makeFieldStyles);
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          style={[
            fieldStyles.input,
            styles.input,
            focused && fieldStyles.focused,
            error ? styles.inputError : null,
            style,
          ]}
          secureTextEntry={!visible}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.green600}
          cursorColor={colors.green700}
          accessibilityLabel={label}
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
        <Pressable
          onPress={() => setVisible((v) => !v)}
          style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          {visible ? (
            <EyeOff size={20} color={colors.muted} />
          ) : (
            <Eye size={20} color={colors.muted} />
          )}
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    row: { justifyContent: 'center' },
    input: { paddingRight: 52 },
    inputError: { borderColor: colors.danger },
    toggle: {
      position: 'absolute',
      right: 4,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
    },
    togglePressed: { backgroundColor: colors.green50 },
    error: { fontSize: 13, color: colors.danger, marginTop: spacing.s1 / 2 },
  });
