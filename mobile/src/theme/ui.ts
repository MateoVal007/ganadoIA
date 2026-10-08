import { StyleSheet } from 'react-native';
import { layout, radius, shadow, spacing, type Palette } from './tokens';

// Estilos de layout compartidos por todas las pantallas para que la app se sienta
// como un solo producto: misma página, mismo ancho máximo, mismas métricas y modales.
export const makeUi = (colors: Palette, bottomInset: number) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    // En tablets el contenido no se estira de borde a borde: se centra con un ancho máximo.
    content: {
      width: '100%',
      maxWidth: layout.contentMax,
      alignSelf: 'center',
      padding: spacing.s4,
      // Deja espacio para el botón flotante y la barra de navegación del sistema.
      paddingBottom: 96 + bottomInset,
      gap: spacing.s4,
    },
    authContent: {
      width: '100%',
      maxWidth: layout.formMax,
      alignSelf: 'center',
      paddingHorizontal: spacing.s5,
      paddingTop: spacing.s6,
      paddingBottom: spacing.s7 + bottomInset,
      gap: spacing.s4,
    },
    metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
    metricCard: { minHeight: 96, justifyContent: 'space-between', gap: spacing.s2 },
    metricLabel: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      color: colors.muted,
    },
    metricValue: {
      fontSize: 22,
      fontWeight: '700',
      letterSpacing: -0.4,
      color: colors.green800,
      fontVariant: ['tabular-nums'],
    },
    modalPage: { flex: 1, backgroundColor: colors.background },
    modalContent: {
      width: '100%',
      maxWidth: layout.formMax + 80,
      alignSelf: 'center',
      padding: spacing.s5,
      paddingBottom: spacing.s7 + bottomInset,
      gap: spacing.s4,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.s3,
      paddingBottom: spacing.s3,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    listRow: {
      gap: 2,
      paddingVertical: spacing.s3,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    listPrimary: { fontSize: 15, fontWeight: '600', color: colors.text },
    listSecondary: { fontSize: 13, lineHeight: 18, color: colors.muted },
    iconTile: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      backgroundColor: colors.green50,
    },
    fab: {
      position: 'absolute',
      right: spacing.s4,
      bottom: spacing.s5,
      ...shadow.lg,
    },
  });

export type Ui = ReturnType<typeof makeUi>;
