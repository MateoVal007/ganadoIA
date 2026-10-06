import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate, money } from '../../utils/format';
import { colors, spacing } from '../../theme/tokens';

const providerLabels: Record<string, string> = { CARD: 'Tarjeta', TRANSFER: 'Transferencia' };

export function AdminPaymentsScreen() {
  const { data, loading, error, reload } = useAdminData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';
  const approved = data?.payments.filter((p) => p.status === 'APPROVED') ?? [];
  const total = approved.reduce((sum, p) => sum + num(p.amountUsd), 0);

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.metrics}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>TOTAL APROBADO</Text>
                <Text style={styles.metricValue}>{money(total, 'USD')}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>APROBADOS</Text>
                <Text style={styles.metricValue}>{approved.length}</Text>
              </Card>
            </View>
            {data.payments.length ? (
              data.payments.map((p, index) => (
                <Card key={index} style={{ gap: spacing.s1 }}>
                  <View style={styles.row}>
                    <Text style={styles.primary}>{text(p.transactionId)}</Text>
                    <Badge>{text(p.status)}</Badge>
                  </View>
                  <Text style={styles.meta}>
                    {text(p.owner)} · Plan {text(p.plan)}
                  </Text>
                  <Text style={styles.meta}>
                    {formatDate(p.paymentDate)} ·{' '}
                    {providerLabels[text(p.provider).toUpperCase()] ?? text(p.provider)}
                  </Text>
                  <Text style={styles.amount}>{money(p.amountUsd, 'USD')}</Text>
                </Card>
              ))
            ) : (
              <Text style={styles.meta}>Sin pagos registrados.</Text>
            )}
          </ScrollView>
        )}
      </AsyncState>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3 },
  metrics: { flexDirection: 'row', gap: spacing.s3 },
  metricCard: { flex: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  metricValue: { fontSize: 18, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  primary: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  amount: { fontSize: 15, fontWeight: '700', color: colors.green700 },
});