import { Text, View, StyleSheet } from 'react-native';
import { radius, type StatusPalette } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

type Tone = keyof StatusPalette;
const statusTone: Record<string, Tone> = {
  ACTIVE: 'success',
  HEALTHY: 'success',
  COMPLETED: 'success',
  AVAILABLE: 'success',
  APPROVED: 'success',
  RESOLVED: 'success',
  TRIAL: 'info',
  IN_TREATMENT: 'info',
  OBSERVATION: 'warning',
  NEW: 'info',
  IN_REVIEW: 'info',
  PENDING: 'warning',
  PAUSED: 'warning',
  INVITED: 'warning',
  PLANNED: 'warning',
  LOW_STOCK: 'warning',
  PAYMENT_PENDING: 'warning',
  WAITING_RESPONSE: 'warning',
  SICK: 'danger',
  DEAD: 'danger',
  MISSING: 'danger',
  EXPIRED: 'danger',
  REJECTED: 'danger',
  FAILED: 'danger',
  SUSPENDED: 'danger',
  CANCELLED: 'neutral',
  INACTIVE: 'neutral',
  SOLD: 'neutral',
  TRANSFERRED: 'neutral',
  ARCHIVED: 'neutral',
  CLOSED: 'neutral',
};
const statusLabels: Record<string, string> = {
  ACTIVE: 'Activo',
  HEALTHY: 'Sana',
  COMPLETED: 'Completado',
  AVAILABLE: 'Disponible',
  TRIAL: 'Prueba',
  IN_TREATMENT: 'En tratamiento',
  OBSERVATION: 'En observación',
  NEW: 'Nueva',
  PENDING: 'Pendiente',
  PAUSED: 'Pausado',
  INVITED: 'Invitación pendiente',
  PLANNED: 'Planificado',
  LOW_STOCK: 'Bajo stock',
  SICK: 'Enferma',
  DEAD: 'Fallecida',
  MISSING: 'Extraviada',
  EXPIRED: 'Vencido',
  CANCELLED: 'Cancelado',
  INACTIVE: 'Inactivo',
  SOLD: 'Vendida',
  TRANSFERRED: 'Transferida',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  FAILED: 'Fallido',
  SUSPENDED: 'Suspendido',
  PAYMENT_PENDING: 'Pago pendiente',
  ARCHIVED: 'Archivado',
  IN_REVIEW: 'En revisión',
  WAITING_RESPONSE: 'Esperando respuesta',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
};

export function Badge({ children }: { children: string }) {
  const { status } = useTheme();
  const key = children.trim().toUpperCase();
  const tone = status[statusTone[key] ?? 'neutral'];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.fg }]} numberOfLines={1}>
        {statusLabels[key] ?? children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    minHeight: 24,
    justifyContent: 'center',
    paddingHorizontal: 9,
    borderRadius: radius.xs,
  },
  text: { fontSize: 12, fontWeight: '600' },
});
