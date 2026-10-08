import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { radius, shadow, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { makeFieldStyles } from './TextField';

export type SelectOption = { value: string; label: string };

type Props = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  /** Muestra un buscador dentro de la lista; por defecto aparece con más de 8 opciones. */
  searchable?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Equivalente móvil del <select> de la web: campo con flecha que abre la lista de opciones.
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Selecciona una opción',
  error,
  disabled,
  searchable,
  style,
}: Props) {
  const { colors, bottomInset } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const field = useThemedStyles(makeFieldStyles);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const showSearch = searchable ?? options.length > 8;
  const selected = options.find((option) => option.value === value);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
  }, [options, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? 'sin seleccionar'}`}
        style={[
          field.input,
          styles.control,
          error ? styles.controlError : null,
          disabled && styles.disabled,
        ]}
      >
        <Text style={selected ? styles.value : styles.placeholder} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </Text>
        <ChevronDown size={18} color={colors.muted} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal transparent animationType="fade" visible={open} onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Cerrar lista" />
        <View style={[styles.sheet, { paddingBottom: spacing.s3 + bottomInset }]}>
          <Text style={styles.sheetTitle}>{label}</Text>
          {showSearch && (
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar…"
              placeholderTextColor={colors.placeholder}
              style={[field.input, styles.search]}
              autoCorrect={false}
            />
          )}
          <FlatList
            data={visible}
            keyExtractor={(option) => option.value}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.empty}>Sin resultados.</Text>}
            renderItem={({ item }) => {
              const active = item.value === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    close();
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    active && styles.optionActive,
                    pressed && !active && styles.optionPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {item.label}
                  </Text>
                  {active && <Check size={18} color={colors.green700} />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    control: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    controlError: { borderColor: colors.danger },
    disabled: { opacity: 0.55 },
    value: { flex: 1, fontSize: 16, color: colors.text },
    placeholder: { flex: 1, fontSize: 16, color: colors.placeholder },
    error: { fontSize: 13, color: colors.danger },
    backdrop: { flex: 1, backgroundColor: colors.overlay },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '70%',
      gap: spacing.s3,
      padding: spacing.s4,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      ...shadow.lg,
    },
    sheetTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
    search: { minHeight: 44 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.s3,
      minHeight: 48,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    optionActive: { backgroundColor: colors.green50, borderColor: colors.softBorder },
    optionPressed: { backgroundColor: colors.surfaceMuted },
    optionText: { flex: 1, fontSize: 16, color: colors.text },
    optionTextActive: { fontWeight: '600', color: colors.green800 },
    empty: { padding: spacing.s4, textAlign: 'center', color: colors.muted },
  });
