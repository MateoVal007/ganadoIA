import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Bell, CheckCircle2, Moon, Sun } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useOffline } from '../../controllers/offline.controller';
import { ConnectionPill } from '../offline/ConnectionCard';
import { radius } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

/** Alterna entre modo claro y oscuro; la elección se guarda en el dispositivo. */
export function ThemeToggle() {
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const Icon = isDark ? Sun : Moon;
  return (
    <Pressable
      onPress={toggleTheme}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      style={({ pressed }) => [
        styles.button,
        isDark && styles.toggleDark,
        pressed && styles.pressed,
      ]}
    >
      <Icon size={20} color={isDark ? '#ffd66b' : colors.text} strokeWidth={isDark ? 2.5 : 2} />
    </Pressable>
  );
}

/** Campana con el número de notificaciones sin leer, igual que en la web. */
export function NotificationBell({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data } = useOwnerData();
  const unread = (data?.notifications ?? []).filter((n) => !n.isRead).length;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Bell size={20} color={colors.text} />
      {unread > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Punto verde cuando hay conexión; si no, el aviso de modo sin conexión toma su lugar. */
export function ConnectionStatus({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const { mode, failed } = useOffline();
  if (mode !== 'online' || failed) return <ConnectionPill onPress={onPress} />;
  return (
    <View accessible accessibilityLabel="Conectado" style={{ paddingHorizontal: 6 }}>
      <CheckCircle2 size={19} color={colors.green700} />
    </View>
  );
}

type OwnerProps = { onOpenMenu: () => void; onOpenNotifications?: () => void; showConnection?: boolean };

export function OwnerHeaderActions({ onOpenMenu, onOpenNotifications, showConnection = true }: OwnerProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      {showConnection && <ConnectionStatus onPress={onOpenMenu} />}
      {onOpenNotifications && <NotificationBell onPress={onOpenNotifications} />}
      <ThemeToggle />
    </View>
  );
}

export function AdminHeaderActions() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <ThemeToggle />
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 12 },
    // Botones cuadrados con borde, como los de la barra superior de la web.
    button: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toggleDark: { borderColor: '#464d55' },
    pressed: { backgroundColor: colors.border },
    badge: {
      position: 'absolute',
      top: -6,
      right: -6,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: colors.chrome,
      backgroundColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { fontSize: 10, fontWeight: '700', color: '#ffffff' },
  });
