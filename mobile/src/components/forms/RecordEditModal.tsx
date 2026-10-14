import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { apiRequest, getFormError } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { SelectField, type SelectOption } from '../ui/SelectField';
import { TextField } from '../ui/TextField';
import { Alert } from '../ui/AppAlert';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { localDateTimeToIso } from '../../utils/datetime';

export type EditField = {
  name: string;
  label: string;
  value?: string;
  required?: boolean;
  /** date: AAAA-MM-DD · datetime: AAAA-MM-DD HH:mm (se envía como en la web). */
  type?: 'text' | 'number' | 'date' | 'datetime' | 'multiline';
  options?: SelectOption[];
};

/** Fecha y hora local en el formato del campo datetime-local de la web. */
export const datetimeLocal = (value: unknown) => {
  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime())
    ? ''
    : new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
        .replace('T', ' ');
};

/**
 * Formulario de edición de un registro, equivalente al botón de acción (RoleAction) del panel
 * web: muestra los mismos campos y envía los cambios al mismo endpoint.
 */
export function RecordEditModal({
  title,
  path,
  method = 'PUT',
  ranchId,
  fields,
  visible,
  onClose,
  onSaved,
}: {
  title: string;
  path: string;
  method?: 'PUT' | 'POST';
  ranchId: number;
  fields: EditField[];
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token } = useAuth();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setValues(Object.fromEntries(fields.map((field) => [field.name, field.value ?? ''])));
    setError(null);
    // Los campos se toman al abrir; editar no debe reiniciarse en cada render.
  }, [visible]);

  const submit = async () => {
    if (!token) return;
    const missing = fields.find((field) => field.required && !values[field.name]?.trim());
    if (missing) {
      setError(`Completa el campo ${missing.label}.`);
      return;
    }
    const body: Record<string, unknown> = { ranchId };
    for (const field of fields) {
      const raw = (values[field.name] ?? '').trim();
      if (!raw) continue;
      if (field.type === 'number') body[field.name] = Number(raw.replace(',', '.'));
      else if (field.type === 'datetime') {
        const iso = localDateTimeToIso(raw);
        if (!iso) {
          setError(`Selecciona una fecha y hora válida en ${field.label}.`);
          return;
        }
        body[field.name] = iso;
      }
      else body[field.name] = raw;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await apiRequest<{ message?: string }>(`/owner/${path}`, {
        method,
        body,
        token,
      });
      Alert.alert('Listo', result.message ?? 'Cambios guardados.');
      onSaved();
      onClose();
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => !saving && onClose()}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={[typography.h1, { flex: 1 }]}>{title}</Text>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
          >
            <X size={22} color={colors.text} />
          </Pressable>
        </View>
        {error && <Notice kind="error" message={error} />}
        {fields.map((field) => {
          const label = `${field.label}${field.required ? ' *' : ''}`;
          const value = values[field.name] ?? '';
          const set = (next: string) =>
            setValues((current) => ({ ...current, [field.name]: next }));
          if (field.options)
            return (
              <SelectField
                key={field.name}
                label={label}
                value={value}
                options={field.options}
                onChange={set}
              />
            );
          return (
            <TextField
              key={field.name}
              label={
                field.type === 'date'
                  ? `${label} (AAAA-MM-DD)`
                  : field.type === 'datetime'
                    ? `${label} (AAAA-MM-DD HH:mm)`
                    : label
              }
              value={value}
              onChangeText={set}
              minDate={field.name === 'endDate' ? values.startDate || undefined : undefined}
              maxDate={field.name === 'startDate' ? values.endDate || undefined : undefined}
              keyboardType={field.type === 'number' ? 'decimal-pad' : 'default'}
              multiline={field.type === 'multiline'}
              placeholder={
                field.type === 'date'
                  ? '2026-09-20'
                  : field.type === 'datetime'
                    ? '2026-09-20 14:30'
                    : undefined
              }
            />
          );
        })}
        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Button label="Cancelar" variant="secondary" onPress={onClose} disabled={saving} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Guardar" loading={saving} onPress={() => void submit()} />
          </View>
        </View>
      </ScrollView>
    </Modal>
  );
}

const makeStyles = ({ ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.modalPage,
    content: ui.modalContent,
    header: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    footer: { flexDirection: 'row', gap: 8 },
  });
