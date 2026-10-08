import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate, money } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

const providerLabels: Record<string, string> = { CARD: 'Tarjeta', TRANSFER: 'Transferencia' };

export function AdminPaymentsScreen() {
  const styles = useThemedStyles(makeStyles);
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

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    metrics: { ...ui.metrics, flexDirection: 'row', gap: spacing.s3 },
    metricCard: { ...ui.metricCard, flex: 1 },
    metricLabel: ui.metricLabel,
    metricValue: ui.metricValue,
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    primary: { fontSize: 15, fontWeight: '700', color: colors.text },
    meta: { fontSize: 13, color: colors.muted },
    amount: { fontSize: 15, fontWeight: '700', color: colors.green700 },
  });
