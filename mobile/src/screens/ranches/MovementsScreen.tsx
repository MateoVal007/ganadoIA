import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { Card } from '../../components/ui/Card';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function MovementsScreen() {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.metrics}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>MOVIMIENTOS</Text>
                <Text style={styles.metricValue}>{data.movements.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>ANIMALES</Text>
                <Text style={styles.metricValue}>{data.animals.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>ZONAS</Text>
                <Text style={styles.metricValue}>{data.zones.length}</Text>
              </Card>
            </View>

            <Card>
              <Text style={typography.h2}>Ocupación de zonas</Text>
              {data.zones.length ? (
                data.zones.map((zone) => {
                  const capacity = num(zone.capacity);
                  const occupancy = num(zone.occupancy);
                  const ratio = capacity > 0 ? Math.min(1, occupancy / capacity) : 0;
                  return (
                    <View key={text(zone.id)} style={styles.zoneRow}>
                      <View style={styles.zoneHeader}>
                        <Text style={styles.zoneName}>{text(zone.name)}</Text>
                        <Text style={styles.zoneValue}>
                          {occupancy}/{capacity || '—'}
                        </Text>
                      </View>
                      <View style={styles.track}>
                        <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.emptyText}>No hay zonas registradas.</Text>
              )}
            </Card>

            <Card style={{ gap: spacing.s2 }}>
              <Text style={typography.h2}>Historial</Text>
              {data.movements.length ? (
                data.movements.map((m, index) => (
                  <View key={index} style={styles.movementRow}>
                    <Text style={styles.movementPrimary}>{text(m.code)}</Text>
                    <Text style={styles.movementMeta}>
                      {text(m.origin, 'Sin origen')} → {text(m.destination, 'Sin destino')}
                    </Text>
                    <Text style={styles.movementMeta}>
                      {formatDate(m.movementDate)} · {text(m.reason, 'Sin motivo')}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No hay movimientos registrados.</Text>
              )}
            </Card>
          </ScrollView>
        )}
      </AsyncState>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    metrics: { ...ui.metrics, flexDirection: 'row', gap: spacing.s3 },
    metricCard: { ...ui.metricCard, flex: 1 },
    metricLabel: ui.metricLabel,
    metricValue: ui.metricValue,
    zoneRow: { gap: spacing.s1, marginTop: spacing.s3 },
    zoneHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    zoneName: { fontSize: 14, fontWeight: '600', color: colors.text },
    zoneValue: { fontSize: 14, color: colors.muted },
    track: {
      height: 8,
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    trackFill: { height: '100%', backgroundColor: colors.green600 },
    emptyText: { color: colors.muted, fontSize: 14, marginTop: spacing.s2 },
    movementRow: {
      paddingVertical: spacing.s2,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 2,
    },
    movementPrimary: { fontSize: 14, fontWeight: '700', color: colors.text },
    movementMeta: { fontSize: 13, color: colors.muted },
  });
