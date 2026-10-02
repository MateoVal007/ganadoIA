import { useMemo, useState } from 'react';
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { Alert, Image, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { LogOut, ChevronDown, X } from 'lucide-react-native';
import { ownerNavigation, sectionsByRole, roleLabels, moduleIcons, type OwnerRole } from './sections';
import { ProfileScreen } from '../screens/auth/ProfileScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { CattleScreen } from '../screens/cattle/CattleScreen';
import { useAuth } from '../context/AuthContext';
import { OwnerDataProvider, useOwnerData } from '../context/OwnerDataContext';
import { colors, spacing, radius } from '../theme/tokens';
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
import { NotificationsScreen } from '../screens/dashboard/NotificationsScreen';
import { FieldReportsScreen } from '../screens/collaborators/FieldReportsScreen';
import { SupportScreen } from '../screens/collaborators/SupportScreen';
import { ChatScreen } from '../screens/chatbot/ChatScreen';

const Drawer = createDrawerNavigator();

function Placeholder({ route }: { route: { name: string } }) {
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
  suscripcion: SubscriptionScreen,
  perfil: ProfileScreen,
  soporte: SupportScreen,
};

function allowedItemsForRole(role?: string) {
  const ids = role && role in sectionsByRole ? sectionsByRole[role as OwnerRole] : [];
  return ownerNavigation.filter((item) => ids.includes(item.id));
}

function RanchSwitcher() {
  const { data, selectRanch } = useOwnerData();
  const [open, setOpen] = useState(false);
  if (!data) return null;
  const currentName = text(data.context?.ranchName, 'Sin rancho activo');

  return (
    <>
      <Pressable style={styles.ranchSwitcher} onPress={() => setOpen(true)}>
        <View style={{ flex: 1 }}>
          <Text style={styles.ranchSwitcherLabel}>RANCHO ACTIVO</Text>
          <Text style={styles.ranchSwitcherName}>{currentName}</Text>
        </View>
        <ChevronDown size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalPage}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Elegir rancho</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.s4, gap: spacing.s2 }}>
            {data.ranches.map((ranch) => (
              <Pressable
                key={text(ranch.ranchId)}
                style={styles.ranchOption}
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
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

function GroupedDrawerContent(props: DrawerContentComponentProps) {
  const { user, logout } = useAuth();
  const items = allowedItemsForRole(user?.role);
  const groups = [...new Set(items.map((item) => item.group))];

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

      <RanchSwitcher />

      {groups.map((group) => (
        <View key={group} style={styles.group}>
          <Text style={styles.groupLabel}>{group}</Text>
          {items
            .filter((item) => item.group === group)
            .map((item) => {
              const Icon = moduleIcons[item.id];
              return (
                <Pressable
                  key={item.id}
                  style={styles.navRow}
                  onPress={() => props.navigation.navigate(item.label)}
                >
                  {Icon && <Icon size={19} color={colors.text} />}
                  <Text style={styles.groupItem}>{item.label}</Text>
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
        <Pressable style={styles.logout} onPress={confirmLogout} hitSlop={8}>
          <LogOut size={18} color="#b4232c" />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </DrawerContentScrollView>
  );
}

function InnerNavigator() {
  const { user } = useAuth();
  const items = useMemo(() => {
    const allowed = allowedItemsForRole(user?.role);
    return allowed.length
      ? allowed
      : ownerNavigation.filter((item) => item.id === 'dashboard');
  }, [user?.role]);

  return (
    <Drawer.Navigator drawerContent={(props) => <GroupedDrawerContent {...props} />}>
      {items.map((item) => (
        <Drawer.Screen
          key={item.id}
          name={item.label}
          component={screensByItemId[item.id] ?? Placeholder}
        />
      ))}
    </Drawer.Navigator>
  );
}

export function AppNavigator() {
  return (
    <OwnerDataProvider>
      <InnerNavigator />
    </OwnerDataProvider>
  );
}

const styles = StyleSheet.create({
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderText: { fontSize: 18, color: colors.text },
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
  ranchSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.s4,
    marginBottom: spacing.s4,
    padding: spacing.s3,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    minHeight: 48,
  },
  ranchSwitcherLabel: { fontSize: 11, color: colors.muted, fontWeight: '700', letterSpacing: 0.5 },
  ranchSwitcherName: { fontSize: 14, fontWeight: '700', color: colors.text },
  group: { marginBottom: spacing.s5, paddingHorizontal: spacing.s4 },
  groupLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    marginBottom: spacing.s2,
    letterSpacing: 1,
  },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2, minHeight: 48 },
  groupItem: { fontSize: 16, color: colors.text },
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
  footer: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.s4,
  },
  logout: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2, minHeight: 48 },
  logoutText: { color: '#b4232c', fontWeight: '700', fontSize: 16 },
  modalPage: { flex: 1, backgroundColor: colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.s5,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  ranchOption: {
    padding: spacing.s4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  ranchOptionName: { fontSize: 15, fontWeight: '700', color: colors.text },
  ranchOptionMeta: { fontSize: 13, color: colors.muted },
});
