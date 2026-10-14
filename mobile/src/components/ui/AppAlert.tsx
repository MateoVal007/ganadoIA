import { useCallback, useEffect, useState } from 'react';
import { Alert as NativeAlert, Modal, StyleSheet, Text, View } from 'react-native';
import { radius, shadow, spacing } from '../../theme/tokens';
import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Button } from './Button';

type AlertButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
};

type AlertItem = { title: string; message?: string; buttons: AlertButton[] };

let show: ((item: AlertItem) => void) | null = null;

/**
 * Reemplazo de `Alert` de react-native con la misma firma, pero con el aspecto de la app
 * (claro u oscuro). Requiere que `AlertHost` esté montado dentro del ThemeProvider.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const list = buttons?.length ? buttons : [{ text: 'Aceptar' }];
    if (show) show({ title, message, buttons: list });
    else NativeAlert.alert(title, message, list);
  },
};

export function AlertHost() {
  const styles = useThemedStyles(makeStyles);
  const [queue, setQueue] = useState<AlertItem[]>([]);

  useEffect(() => {
    show = (item) => setQueue((current) => [...current, item]);
    return () => {
      show = null;
    };
  }, []);

  const current = queue[0];
  const close = useCallback(() => setQueue((items) => items.slice(1)), []);
  if (!current) return null;

  const press = (button: AlertButton) => {
    close();
    Promise.resolve()
      .then(() => button.onPress?.())
      .catch(() => {
        Alert.alert('No se pudo completar la acción', 'Inténtalo nuevamente.');
      });
  };
  const cancel = current.buttons.find((button) => button.style === 'cancel');
  const stacked = current.buttons.length > 2;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => cancel && press(cancel)}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title}>{current.title}</Text>
          {current.message ? <Text style={styles.message}>{current.message}</Text> : null}
          <View style={[styles.actions, stacked && styles.actionsStacked]}>
            {current.buttons.map((button) => (
              <View key={button.text} style={stacked ? undefined : styles.action}>
                <Button
                  label={button.text}
                  size="sm"
                  variant={
                    button.style === 'destructive'
                      ? 'danger'
                      : button.style === 'cancel'
                        ? 'secondary'
                        : 'primary'
                  }
                  onPress={() => press(button)}
                />
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'center',
      padding: spacing.s5,
      backgroundColor: colors.overlay,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
      gap: spacing.s3,
      padding: spacing.s5,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.xl,
      backgroundColor: colors.surface,
      ...shadow.lg,
    },
    title: { fontSize: 18, fontWeight: '700', color: colors.text },
    message: { fontSize: 15, lineHeight: 22, color: colors.muted },
    actions: { flexDirection: 'row', gap: spacing.s2, marginTop: spacing.s2 },
    action: { flex: 1 },
    actionsStacked: { flexDirection: 'column' },
  });
