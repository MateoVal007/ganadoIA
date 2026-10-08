import type { ComponentType } from 'react';
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { Image, Pressable, Text, View, StyleSheet } from 'react-native';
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

import { BrandMark } from '../components/ui/BrandMark';
import { AdminHeaderActions } from '../components/ui/HeaderActions';

import { useTheme, useThemedStyles, type AppTheme } from '../theme/ThemeContext';
import { Alert } from '../components/ui/AppAlert';

const Drawer = createDrawerNavigator();

const items: Array<{
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; color?: string }>;
  component: ComponentType;
}> = [
  {
    id: 'dashboard',
    label: 'Panel principal',
    icon: LayoutDashboard,
    component: AdminDashboardScreen,
  },
  { id: 'clientes', label: 'Clientes', icon: Users, component: AdminClientsScreen },
  { id: 'planes', label: 'Planes', icon: FileText, component: AdminPlansScreen },
  {
    id: 'suscripciones',
    label: 'Suscripciones',
    icon: CreditCard,
    component: AdminSubscriptionsScreen,
  },
  { id: 'pagos', label: 'Pagos', icon: WalletCards, component: AdminPaymentsScreen },
  { id: 'soporte', label: 'Soporte', icon: Headphones, component: AdminSupportAgentsScreen },
  { id: 'perfil', label: 'Mi perfil', icon: Settings, component: ProfileScreen },
];

function DrawerContent(props: DrawerContentComponentProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { user, logout } = useAuth();
  const activeRoute = props.state.routes[props.state.index]?.name;

  const confirmLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={styles.brand}>
        <BrandMark size={34} />
      </View>

      <View style={styles.group}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.label;
          return (
            <Pressable
              key={item.id}
              style={({ pressed }) => [
                styles.navRow,
                active && styles.navRowActive,
                pressed && !active && styles.pressedSurface,
              ]}
              onPress={() => {
                props.navigation.navigate(item.label);
                props.navigation.closeDrawer();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Icon size={19} color={active ? colors.green700 : colors.muted} />
              <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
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
        <Pressable
          style={({ pressed }) => [styles.logout, pressed && styles.logoutPressed]}
          onPress={confirmLogout}
          hitSlop={8}
          accessibilityRole="button"
        >
          <LogOut size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </DrawerContentScrollView>
  );
}

export function AdminNavigator() {
  const { drawerScreenOptions } = useTheme();
  return (
    <AdminDataProvider>
      <Drawer.Navigator
        drawerContent={(props) => <DrawerContent {...props} />}
        screenOptions={{ ...drawerScreenOptions, headerRight: () => <AdminHeaderActions /> }}
      >
        {items.map((item) => (
          <Drawer.Screen key={item.id} name={item.label} component={item.component} />
        ))}
      </Drawer.Navigator>
    </AdminDataProvider>
  );
}

const makeStyles = ({ drawerStyles }: AppTheme) =>
  StyleSheet.create({
    ...drawerStyles,
    group: { ...drawerStyles.group, gap: 2 },
  });
