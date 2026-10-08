import type { ComponentType } from 'react';
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { Image, Pressable, Text, View, StyleSheet } from 'react-native';
import { Headphones, LogOut, UserRound } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { SupportInboxScreen } from '../screens/collaborators/SupportScreen';
import { ProfileScreen } from '../screens/auth/ProfileScreen';
import { BrandMark } from '../components/ui/BrandMark';
import { AdminHeaderActions } from '../components/ui/HeaderActions';
import { useTheme, useThemedStyles, type AppTheme } from '../theme/ThemeContext';
import { Alert } from '../components/ui/AppAlert';

const Drawer = createDrawerNavigator();

// Mismas dos vistas del panel de soporte web: bandeja de casos y perfil.
const items: Array<{
  id: string;
  label: string;
  title: [string, string];
  icon: ComponentType<{ size?: number; color?: string }>;
  component: ComponentType;
}> = [
  {
    id: 'casos',
    label: 'Bandeja de casos',
    title: ['Casos de soporte', 'Acepta solicitudes y acompaña al cliente hasta resolverlas.'],
    icon: Headphones,
    component: SupportInboxScreen,
  },
  {
    id: 'perfil',
    label: 'Mi perfil',
    title: ['Configuración del perfil', 'Administra tus datos y contraseña.'],
    icon: UserRound,
    component: ProfileScreen,
  },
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
            <Text style={styles.profileRole}>Agente de soporte</Text>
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

function HeaderTitle({ title, subtitle }: { title: string; subtitle: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={{ flexShrink: 1 }}>
      <Text style={styles.headerTitleText} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.headerSubtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    </View>
  );
}

/** Panel del agente de soporte en la app, el mismo que "Centro de Soporte" en la web. */
export function SupportNavigator() {
  const { drawerScreenOptions } = useTheme();
  return (
    <Drawer.Navigator
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{ ...drawerScreenOptions, headerRight: () => <AdminHeaderActions /> }}
    >
      {items.map((item) => (
        <Drawer.Screen
          key={item.id}
          name={item.label}
          component={item.component}
          options={{
            headerTitle: () => <HeaderTitle title={item.title[0]} subtitle={item.title[1]} />,
          }}
        />
      ))}
    </Drawer.Navigator>
  );
}

const makeStyles = ({ colors, drawerStyles }: AppTheme) =>
  StyleSheet.create({
    ...drawerStyles,
    group: { ...drawerStyles.group, gap: 2 },
    headerTitleText: { fontSize: 16, fontWeight: '700', color: colors.text },
    headerSubtitle: { fontSize: 11, color: colors.muted },
  });
