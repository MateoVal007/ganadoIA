import type { ComponentType } from 'react';
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { Alert, Image, Pressable, Text, View, StyleSheet } from 'react-native';
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  WalletCards,
  Headphones,
  Settings,
  LogOut,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { AdminDataProvider } from '../context/AdminDataContext';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminClientsScreen } from '../screens/admin/AdminClientsScreen';
import { AdminPlansScreen } from '../screens/admin/AdminPlansScreen';
import { AdminSubscriptionsScreen } from '../screens/admin/AdminSubscriptionsScreen';
import { AdminPaymentsScreen } from '../screens/admin/AdminPaymentsScreen';
import { AdminSupportAgentsScreen } from '../screens/admin/AdminSupportAgentsScreen';
import { ProfileScreen } from '../screens/auth/ProfileScreen';
import { colors, spacing } from '../theme/tokens';

const Drawer = createDrawerNavigator();

const items: Array<{ id: string; label: string; icon: ComponentType<{ size?: number; color?: string }>; component: ComponentType }> = [
  { id: 'dashboard', label: 'Panel principal', icon: LayoutDashboard, component: AdminDashboardScreen },
  { id: 'clientes', label: 'Clientes', icon: Users, component: AdminClientsScreen },
  { id: 'planes', label: 'Planes', icon: FileText, component: AdminPlansScreen },
  { id: 'suscripciones', label: 'Suscripciones', icon: CreditCard, component: AdminSubscriptionsScreen },
  { id: 'pagos', label: 'Pagos', icon: WalletCards, component: AdminPaymentsScreen },
  { id: 'soporte', label: 'Soporte', icon: Headphones, component: AdminSupportAgentsScreen },
  { id: 'perfil', label: 'Mi perfil', icon: Settings, component: ProfileScreen },
];

function DrawerContent(props: DrawerContentComponentProps) {
  const { user, logout } = useAuth();

  const confirmLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={styles.brand}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>G</Text>
        </View>
        <Text style={styles.brandName}>GanadoIA</Text>
      </View>

      <View style={styles.group}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Pressable
              key={item.id}
              style={styles.navRow}
              onPress={() => props.navigation.navigate(item.label)}
            >
              <Icon size={19} color={colors.text} />
              <Text style={styles.navLabel}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {user && (
        <View style={styles.profile}>
          {user.profileImageData ? (
            <Image source={{ uri: user.profileImageData }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>{user.firstName[0]}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>
              {user.firstName} {user.lastName}
            </Text>
            <Text style={styles.profileRole}>Administrador de plataforma</Text>
          </View>
        </View>
      )}

      <View style={styles.footer}>
        <Pressable style={styles.logout} onPress={confirmLogout} hitSlop={8}>
          <LogOut size={18} color="#b4232c" />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </DrawerContentScrollView>
  );
}

export function AdminNavigator() {
  return (
    <AdminDataProvider>
      <Drawer.Navigator drawerContent={(props) => <DrawerContent {...props} />}>
        {items.map((item) => (
          <Drawer.Screen key={item.id} name={item.label} component={item.component} />
        ))}
      </Drawer.Navigator>
    </AdminDataProvider>
  );
}

const styles = StyleSheet.create({
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s2,
    paddingBottom: spacing.s3,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.green600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  brandName: { fontSize: 18, fontWeight: '700', color: colors.text },
  group: { marginBottom: spacing.s5, paddingHorizontal: spacing.s4, gap: spacing.s1 },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2, minHeight: 48 },
  navLabel: { fontSize: 16, color: colors.text },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
    marginHorizontal: spacing.s4,
    marginBottom: spacing.s3,
  },
  avatarImage: { width: 36, height: 36, borderRadius: 18 },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.green100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: { color: colors.green800, fontWeight: '700' },
  profileName: { fontSize: 14, fontWeight: '700', color: colors.text },
  profileRole: { fontSize: 12, color: colors.muted },
  footer: { marginTop: 'auto', borderTopWidth: 1, borderTopColor: colors.border, padding: spacing.s4 },
  logout: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2, minHeight: 48 },
  logoutText: { color: '#b4232c', fontWeight: '700', fontSize: 16 },
});