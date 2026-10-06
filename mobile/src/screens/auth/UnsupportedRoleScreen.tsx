import { Text, View, StyleSheet } from 'react-native';
import { ShieldAlert } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const roleLabels: Record<string, string> = {
  PLATFORM_ADMIN: 'Administrador de plataforma',
  SUPPORT: 'Soporte',
};

export function UnsupportedRoleScreen() {
  const { user, logout } = useAuth();
  const label = user ? (roleLabels[user.role] ?? user.role) : '';

  return (
    <View style={styles.page}>
      <ShieldAlert size={40} color={colors.muted} />
      <Text style={styles.title}>Esta cuenta no tiene una vista en la app móvil</Text>
      <Text style={styles.body}>
        Tu cuenta es de tipo "{label}". Ese panel (
        {user?.role === 'PLATFORM_ADMIN' ? 'administración de la plataforma' : 'gestión de soporte'}
        ) solo está disponible desde la versión web de GanadoIA por ahora.
      </Text>
      <Button label="Cerrar sesión" variant="secondary" onPress={() => logout()} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.s6,
    gap: spacing.s3,
    backgroundColor: colors.background,
  },
  title: { ...typography.h2, color: colors.text, textAlign: 'center' },
  body: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
