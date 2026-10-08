import { StyleSheet } from 'react-native';
import { radius, spacing, type Palette } from '../theme/tokens';

// Cabecera y panel lateral con el mismo lenguaje visual que la web.
export const makeDrawerScreenOptions = (colors: Palette) => ({
  headerStyle: { backgroundColor: colors.chrome },
  headerShadowVisible: true,
  headerTintColor: colors.text,
  headerTitleStyle: { fontSize: 17, fontWeight: '600' as const, color: colors.text },
  drawerType: 'front' as const,
  drawerStyle: { width: 300, maxWidth: '86%' as const, backgroundColor: colors.chrome },
  overlayColor: colors.overlay,
  sceneStyle: { backgroundColor: colors.background },
  swipeEdgeWidth: 32,
});

export type DrawerScreenOptions = ReturnType<typeof makeDrawerScreenOptions>;

export const makeDrawerStyles = (colors: Palette) =>
  StyleSheet.create({
    brand: {
      paddingHorizontal: spacing.s4,
      paddingTop: spacing.s2,
      paddingBottom: spacing.s4,
      marginBottom: spacing.s3,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    group: { marginBottom: spacing.s4, paddingHorizontal: spacing.s3 },
    groupLabel: {
      marginBottom: spacing.s1,
      paddingHorizontal: spacing.s2,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.9,
      color: colors.muted,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      minHeight: 44,
      paddingHorizontal: spacing.s2 + 2,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    navRowActive: {
      backgroundColor: colors.green50,
      borderWidth: 1,
      borderColor: colors.softBorder,
    },
    pressedSurface: { backgroundColor: colors.chromeAlt },
    navLabel: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.text },
    navLabelActive: { fontWeight: '600', color: colors.green800 },
    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      marginHorizontal: spacing.s3,
      marginBottom: spacing.s3,
      padding: spacing.s3,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.chromeAlt,
    },
    avatarImage: { width: 38, height: 38, borderRadius: 19 },
    avatarFallback: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.green100,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarFallbackText: { color: colors.green800, fontWeight: '700' },
    profileName: { fontSize: 14, fontWeight: '600', color: colors.text },
    profileRole: { fontSize: 12, color: colors.muted },
    footer: {
      marginTop: 'auto',
      paddingHorizontal: spacing.s3,
      paddingVertical: spacing.s3,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    logout: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      minHeight: 44,
      paddingHorizontal: spacing.s2 + 2,
      borderRadius: radius.sm,
    },
    logoutPressed: { backgroundColor: colors.dangerSoft },
    logoutText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
  });

export type DrawerStyles = ReturnType<typeof makeDrawerStyles>;
