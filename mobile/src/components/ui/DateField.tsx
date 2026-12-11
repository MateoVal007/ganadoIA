import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { Alert } from './AppAlert';

/** Quita del texto las aclaraciones de formato, como "(AAAA-MM-DD)" o "(HH:mm)". */
function removeFormatHints(label: string) {
  let result = '';
  let cursor = 0;
  while (cursor < label.length) {
    const open = label.indexOf('(', cursor);
    const close = open === -1 ? -1 : label.indexOf(')', open);
    if (close === -1) break;
    const inner = label.slice(open + 1, close);
    const isHint = inner.includes('AAAA') || inner.includes('HH:mm');
    const before = label.slice(cursor, open);
    // Como antes, la aclaración se quita junto con los espacios que la preceden.
    result += isHint ? before.trimEnd() : before + label.slice(open, close + 1);
    cursor = close + 1;
  }
  return (result + label.slice(cursor)).trim();
}

export function DateField({
  label,
  value,
  onChange,
  disabled,
  placeholder,
  minDate,
  maxDate,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
}) {
  const theme = useTheme();
  const withTime = /hora|HH:mm/i.test(label);
  const cleanLabel = removeFormatHints(label);
  const parsed = new Date(value.replace(' ', 'T') + (value.length === 10 ? 'T12:00:00' : ''));
  const initial = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const commit = (date: Date) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    const day = local.toISOString().slice(0, 10);
    if ((minDate && day < minDate) || (maxDate && day > maxDate)) {
      Alert.alert('Fecha fuera del rango', 'Selecciona una fecha dentro del periodo permitido.');
      return;
    }
    onChange(
      local
        .toISOString()
        .slice(0, withTime ? 16 : 10)
        .replace('T', ' '),
    );
  };
  const open = () => {
    try {
      DateTimePickerAndroid.open({
        value: initial,
        mode: 'date',
        minimumDate: minDate ? new Date(`${minDate}T00:00:00`) : undefined,
        maximumDate: maxDate ? new Date(`${maxDate}T23:59:59`) : undefined,
        onChange: (event, date) => {
          if (event.type !== 'set' || !date) return;
          if (!withTime) {
            commit(date);
            return;
          }
          DateTimePickerAndroid.open({
            value: date,
            mode: 'time',
            is24Hour: true,
            onChange: (timeEvent, time) => {
              if (timeEvent.type === 'set' && time) commit(time);
            },
          });
        },
      });
    } catch {
      Alert.alert('No se pudo abrir el calendario', 'Vuelve a intentar seleccionar la fecha.');
    }
  };
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: '600' }}>
        {cleanLabel}
      </Text>
      <Pressable
        disabled={disabled}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${cleanLabel}: ${value || 'Seleccionar fecha'}`}
        style={{
          minHeight: 48,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderWidth: 1,
          borderColor: theme.colors.inputBorder,
          borderRadius: 12,
          backgroundColor: theme.colors.inputBg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <CalendarDays size={20} color={theme.colors.green700} />
        <Text style={{ flex: 1, color: theme.colors.text, fontSize: 16 }}>
          {value
            ? `${initial.toLocaleDateString('es-BO')}${withTime ? ` · ${value.slice(11, 16)}` : ''}`
            : placeholder || 'Seleccionar fecha'}
        </Text>
      </Pressable>
    </View>
  );
}
