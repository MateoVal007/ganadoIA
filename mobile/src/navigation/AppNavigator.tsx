import { useMemo, useState } from 'react';
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { Image, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { LogOut, ChevronDown, Menu, X } from 'lucide-react-native';
import {
  ownerNavigation,
  sectionsByRole,
  roleLabels,
  moduleIcons,
  sectionTitles,
  type OwnerRole,
} from './sections';
import { ProfileScreen } from '../screens/auth/ProfileScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { CattleScreen } from '../screens/cattle/CattleScreen';
import { useAuth } from '../context/AuthContext';
import { OwnerDataProvider, useOwnerData } from '../context/OwnerDataContext';
import { spacing, radius, shadow } from '../theme/tokens';
import { fonts } from '../theme/typography';
import { BrandMark } from '../components/ui/BrandMark';

import { ConnectionCard, OfflineReconnectPrompt } from '../components/offline/ConnectionCard';
import { SyncSheet } from '../components/offline/SyncSheet';
import { useOffline } from '../controllers/offline.controller';
import { text, num } from '../utils/format';
import { ZonesScreen } from '../screens/ranches/ZonesScreen';
import { VeterinaryScreen } from '../screens/veterinary/VeterinaryScreen';
import { RanchesScreen } from '../screens/ranches/RanchesScreen';
import { FeedingScreen } from '../screens/feeding/FeedingScreen';
import { InventoryScreen } from '../screens/inventory/InventoryScreen';
import { CollaboratorsScreen } from '../screens/collaborators/CollaboratorsScreen';
import { FinancesScreen } from '../screens/finances/FinancesScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { SubscriptionScreen } from '../screens/subscription/SubscriptionScreen';
import { WeightsScreen } from '../screens/cattle/WeightsScreen';
import { MovementsScreen } from '../screens/ranches/MovementsScreen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConnectionStatus, OwnerHeaderActions } from '../components/ui/HeaderActions';
import { NotificationsScreen } from '../screens/dashboard/NotificationsScreen';
import { FieldReportsScreen } from '../screens/collaborators/FieldReportsScreen';
import { SupportScreen } from '../screens/collaborators/SupportScreen';
import { ChatScreen } from '../screens/chatbot/ChatScreen';
import { RanchChatScreen } from '../screens/chatbot/RanchChatScreen';
import { useTheme, useThemedStyles, type AppTheme } from '../theme/ThemeContext';
import { Alert } from '../components/ui/AppAlert';

const Drawer = createDrawerNavigator();

function Placeholder({ route }: { route: { name: string } }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.placeholder}>
      <Text style={styles.placeholderText}>{route.name}</Text>
    </View>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- React Navigation screen registry mixes components with different prop shapes
const screensByItemId: Record<string, React.ComponentType<any>> = {
  dashboard: DashboardScreen,
  ganado: CattleScreen,
  movimientos: MovementsScreen,
  zonas: ZonesScreen,
  pesajes: WeightsScreen,
  veterinaria: VeterinaryScreen,
  ranchos: RanchesScreen,
  alimentacion: FeedingScreen,
  inventario: InventoryScreen,
  notificaciones: NotificationsScreen,
  colaboradores: CollaboratorsScreen,
  campo: FieldReportsScreen,
  finanzas: FinancesScreen,
  reportes: ReportsScreen,
  chat: ChatScreen,
  mensajes: RanchChatScreen,
  suscripcion: SubscriptionScreen,
  perfil: ProfileScreen,
  soporte: SupportScreen,
};

function allowedItemsForRole(role?: string) {
  const ids = role && role in sectionsByRole ? sectionsByRole[role as OwnerRole] : [];
  return ownerNavigation
    .filter((item) => ids.includes(item.id))
    .map((item) =>
      item.id === 'movimientos' && role === 'FIELD_COLLABORATOR'
        ? { ...item, label: 'Movimiento de vacas' }
        : item,
    );
}

/** Cabecera compartida: las acciones nunca compiten con la descripción. */
function SectionHeader({ id, onOpenMenu, onOpenNotifications }: {
  id: string;
  onOpenMenu: () => void;
  onOpenNotifications?: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [title, subtitle] = sectionTitles[id] ?? [id, ''];
  return (
    <View style={[styles.sectionHeader, {
      paddingTop: insets.top + 6,
      paddingLeft: Math.max(insets.left, 12),
      paddingRight: Math.max(insets.right, 12),
    }]}>
      <View style={styles.headerTopRow}>
        <Pressable onPress={onOpenMenu} accessibilityRole="button"
          accessibilityLabel="Abrir menú" style={styles.menuButton}>
          <Menu size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitleText}>{title}</Text>
        <OwnerHeaderActions onOpenMenu={onOpenMenu}
          onOpenNotifications={onOpenNotifications} showConnection={false} />
      </View>
      <View style={styles.headerDetails}>
        {subtitle !== '' && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
        <ConnectionStatus onPress={onOpenMenu} />
      </View>
    </View>
  );
}

function RanchSwitcher() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, selectRanch } = useOwnerData();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!data) return null;
  const currentName = text(data.context?.ranchName, 'Sin rancho activo');
  // Como en la web: quien trabaja para varios propietarios elige primero el propietario.
  const usesOwnerSelector =
    !!user && ['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER'].includes(user.role);
  const owners = data.ranches.reduce<Array<{ id: string; name: string }>>((result, item) => {
    const id = text(item.ownerUserId, '');
    if (id && !result.some((owner) => owner.id === id))
      result.push({ id, name: text(item.ownerName, text(item.organizationName)) });
    return result;
  }, []);
  const activeOwner = owners.find((owner) => owner.id === text(data.context?.ownerUserId, ''));
  const groups =
    usesOwnerSelector && owners.length
      ? owners.map((owner) => ({
          owner,
          ranches: data.ranches.filter((item) => text(item.ownerUserId, '') === owner.id),
        }))
      : [{ owner: null, ranches: data.ranches }];

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.ranchSwitcher, pressed && styles.pressedSurface]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Rancho activo: ${currentName}. Cambiar rancho`}
      >
        <View style={{ flex: 1 }}>
          {usesOwnerSelector && activeOwner && (
            <Text style={styles.ranchSwitcherLabel} numberOfLines={1}>
              Propietario: {activeOwner.name}
            </Text>
          )}
          <Text style={styles.ranchSwitcherLabel}>Rancho activo</Text>
          <Text style={styles.ranchSwitcherName} numberOfLines={1}>
            {currentName}
          </Text>
        </View>
        <ChevronDown size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalPage}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Elegir rancho</Text>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={8}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <X size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.s4, gap: spacing.s2 }}>
            {groups.map(({ owner, ranches }) => (
              <View key={owner?.id ?? 'all'} style={{ gap: spacing.s2 }}>
                {owner && <Text style={styles.ownerGroupLabel}>Propietario: {owner.name}</Text>}
                {ranches.map((ranch) => (
                  <Pressable
                    key={text(ranch.ranchId)}
                    style={({ pressed }) => [
                      styles.ranchOption,
                      num(ranch.ranchId) === num(data.context?.ranchId) && styles.ranchOptionActive,
                      pressed && styles.pressedSurface,
                    ]}
                    onPress={() => {
                      selectRanch(num(ranch.ranchId));
                      setOpen(false);
                    }}
                  >
                    <Text style={styles.ranchOptionName}>{text(ranch.ranchName)}</Text>
                    <Text style={styles.ranchOptionMeta}>
                      {[text(ranch.city, ''), text(ranch.country, '')].filter(Boolean).join(', ')}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

function GroupedDrawerContent(props: DrawerContentComponentProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { user, logout } = useAuth();
  const items = allowedItemsForRole(user?.role);
  const groups = [...new Set(items.map((item) => item.group))];
  const ranchIds = useRanchIds();
  const activeRoute = props.state.routes[props.state.index]?.name;

  const { pending } = useOffline();
  const confirmLogout = () => {
    Alert.alert(
      'Cerrar sesión',
      pending
        ? `Tienes ${pending} cambio${pending === 1 ? '' : 's'} sin subir. Quedarán guardados en este teléfono y podrás subirlos cuando vuelvas a ingresar con esta cuenta.`
        : '¿Seguro que quieres salir de tu cuenta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => logout() },
      ],
    );
  };

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={styles.brand}>
        <BrandMark size={34} />
      </View>

      <RanchSwitcher />
      <ConnectionCard ranchIds={ranchIds} />

      {groups.map((group) => (
        <View key={group} style={styles.group}>
          <Text style={styles.groupLabel}>{group}</Text>
          {items
            .filter((item) => item.group === group)
            .map((item) => {
              const Icon = moduleIcons[item.id];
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
                  {Icon && <Icon size={19} color={active ? colors.green700 : colors.muted} />}
                  <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
        </View>
      ))}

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
            <Text style={styles.profileRole}>
              {user.role in roleLabels ? roleLabels[user.role as OwnerRole] : user.role}
            </Text>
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

/** Ranchos que se descargan al teléfono para trabajar sin conexión. */
function useRanchIds() {
  const { data } = useOwnerData();
  return useMemo(
    () => (data?.ranches ?? []).map((ranch) => num(ranch.ranchId)).filter((id) => id > 0),
    [data?.ranches],
  );
}

function InnerNavigator() {
  const { drawerScreenOptions } = useTheme();
  const { user } = useAuth();
  const ranchIds = useRanchIds();
  const items = useMemo(() => {
    const allowed = allowedItemsForRole(user?.role);
    return allowed.length ? allowed : ownerNavigation.filter((item) => item.id === 'dashboard');
  }, [user?.role]);

  const hasNotifications = items.some((item) => item.id === 'notificaciones');

  return (
    <>
      <Drawer.Navigator
        drawerContent={(props) => <GroupedDrawerContent {...props} />}
        screenOptions={({ navigation }) => ({
          ...drawerScreenOptions,
          // Conexión, notificaciones y tema en todas las pantallas; el aviso offline abre el menú para sincronizar.
          headerRight: () => (
            <OwnerHeaderActions
              onOpenMenu={() => navigation.openDrawer()}
              onOpenNotifications={
                hasNotifications ? () => navigation.navigate('Notificaciones') : undefined
              }
            />
          ),
        })}
      >
        {items.map((item) => (
          <Drawer.Screen
            key={item.id}
            name={item.label}
            component={screensByItemId[item.id] ?? Placeholder}
            options={{
              header: ({ navigation }) => (
                <SectionHeader id={item.id} onOpenMenu={() => navigation.openDrawer()}
                  onOpenNotifications={hasNotifications
                    ? () => navigation.navigate('Notificaciones') : undefined} />
              ),
            }}
          />
        ))}
      </Drawer.Navigator>
      <OfflineReconnectPrompt ranchIds={ranchIds} />
      <SyncSheet ranchIds={ranchIds} />
    </>
  );
}

export function AppNavigator() {
  return (
    <OwnerDataProvider>
      <InnerNavigator />
    </OwnerDataProvider>
  );
}

const makeStyles = ({ colors, drawerStyles }: AppTheme) =>
  StyleSheet.create({
    ...drawerStyles,
    placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    placeholderText: { fontSize: 18, color: colors.text },
    ranchSwitcher: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s2,
      minHeight: 56,
      marginHorizontal: spacing.s3,
      marginBottom: spacing.s4,
      paddingHorizontal: spacing.s3,
      paddingVertical: spacing.s2,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      ...shadow.sm,
    },
    ranchSwitcherLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
    ownerGroupLabel: {
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.4,
      color: colors.muted,
      marginTop: spacing.s2,
    },
    sectionHeader: {
      backgroundColor: colors.chrome,
      paddingBottom: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    menuButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
    headerDetails: {
      flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
      columnGap: 8, rowGap: 4, paddingTop: 3,
    },
    headerTitleText: { flex: 1, minWidth: 0, fontSize: 16, fontWeight: '700', color: colors.text },
    headerSubtitle: { flexGrow: 1, flexShrink: 1, flexBasis: 200, fontSize: 11, color: colors.muted },
    ranchSwitcherName: { fontSize: 15, fontWeight: '600', color: colors.text },
    modalPage: { flex: 1, backgroundColor: colors.background },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.s5,
      paddingTop: spacing.s6,
      paddingBottom: spacing.s4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    },
    modalTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
    closeButton: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceMuted,
    },
    ranchOption: {
      gap: 2,
      padding: spacing.s4,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    ranchOptionActive: { borderColor: colors.green600, backgroundColor: colors.green50 },
    ranchOptionName: { fontSize: 15, fontWeight: '600', color: colors.text },
    ranchOptionMeta: { fontSize: 13, color: colors.muted },
  });
