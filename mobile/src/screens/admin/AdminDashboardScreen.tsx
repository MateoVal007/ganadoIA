import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money } from '../../utils/format';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

export function AdminDashboardScreen() {
  const { data, loading, error, reload } = useAdminData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  const active = data?.subscriptions.filter((s) => ['ACTIVE', 'TRIAL'].includes(text(s.status))).length ?? 0;
  const trials = data?.subscriptions.filter((s) => s.status === 'TRIAL').length ?? 0;
  const income =
    data?.payments.filter((p) => p.status === 'APPROVED').reduce((sum, p) => sum + num(p.amount), 0) ?? 0;

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.metrics}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>TOTAL CLIENTES</Text>
                <Text style={styles.metricValue}>{data.clients.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>SUSCRIPCIONES ACTIVAS</Text>
                <Text style={styles.metricValue}>{active}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>PRUEBAS GRATUITAS</Text>
                <Text style={styles.metricValue}>{trials}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>INGRESOS APROBADOS</Text>
                <Text style={styles.metricValue}>{money(income, 'USD')}</Text>
              </Card>
            </View>

            <Card style={{ gap: spacing.s2 }}>
              <Text style={typography.h2}>Últimos clientes</Text>
              {data.clients.slice(0, 5).map((c) => (
                <View key={text(c.organizationId)} style={styles.row}>
                  <View style={{ flex: 1, marginRight: spacing.s2 }}>
                    <Text style={styles.rowPrimary}>{text(c.owner)}</Text>
                    <Text style={styles.rowMeta}>
                      {text(c.organization)} · {text(c.country)}
                    </Text>
                  </View>
                  <Badge>{text(c.subscriptionStatus)}</Badge>
                </View>
              ))}
              {!data.clients.length && <Text style={styles.rowMeta}>Sin clientes registrados.</Text>}
            </Card>

            <Card style={{ gap: spacing.s2 }}>
              <Text style={typography.h2}>Distribución por plan</Text>
              {data.plans.map((p) => {
                const count = data.clients.filter((c) => c.planCode === p.code).length;
                const ratio = data.clients.length ? count / data.clients.length : 0;
                return (
                  <View key={text(p.id)} style={{ gap: spacing.s1 }}>
                    <View style={styles.row}>
                      <Text style={styles.rowPrimary}>{text(p.name)}</Text>
                      <Text style={styles.rowMeta}>{count}</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
                    </View>
                  </View>
                );
              })}
            </Card>
          </ScrollView>
        )}
      </AsyncState>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3, paddingBottom: 40 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
  metricCard: { flexBasis: '47%', flexGrow: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  metricValue: { fontSize: 22, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowPrimary: { fontSize: 14, fontWeight: '700', color: colors.text },
  rowMeta: { fontSize: 12, color: colors.muted },
  track: { height: 6, borderRadius: 99, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  trackFill: { height: '100%', backgroundColor: colors.green600 },
});