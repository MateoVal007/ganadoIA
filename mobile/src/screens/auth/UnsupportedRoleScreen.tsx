import { Text, View, StyleSheet } from 'react-native';
import { LogOut, ShieldAlert } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { BrandMark } from '../../components/ui/BrandMark';
import { radius, shadow, spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

const roleLabels: Record<string, string> = {
  PLATFORM_ADMIN: 'Administrador de plataforma',
  SUPPORT: 'Soporte',
};

export function UnsupportedRoleScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { user, logout } = useAuth();
  const label = user ? (roleLabels[user.role] ?? user.role) : '';

  return (
    <View style={styles.page}>
      <BrandMark size={34} />
      <View style={styles.card}>
        <View style={styles.icon}>
          <ShieldAlert size={26} color={colors.green700} />
        </View>
        <Text style={styles.title}>Esta cuenta no tiene una vista en la app móvil</Text>
        <Text style={styles.body}>
          Tu cuenta es de tipo "{label}". Ese panel (
          {user?.role === 'PLATFORM_ADMIN'
            ? 'administración de la plataforma'
            : 'gestión de soporte'}
          ) solo está disponible desde la versión web de GanadoIA por ahora.
        </Text>
        <Button label="Cerrar sesión" variant="secondary" icon={LogOut} onPress={() => logout()} />
      </View>
    </View>
  );
}

const makeStyles = ({ colors, typography }: AppTheme) =>
  StyleSheet.create({
    page: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.s5,
      gap: spacing.s5,
      backgroundColor: colors.background,
    },
    card: {
      width: '100%',
      maxWidth: 440,
      alignItems: 'stretch',
      gap: spacing.s3,
      padding: spacing.s5,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.xl,
      backgroundColor: colors.surface,
      ...shadow.md,
    },
    icon: {
      alignSelf: 'center',
      width: 56,
      height: 56,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.lg,
      backgroundColor: colors.green50,
    },
    title: { ...typography.h1, fontSize: 22, textAlign: 'center' },
    body: { ...typography.body, color: colors.muted, textAlign: 'center' },
  });
