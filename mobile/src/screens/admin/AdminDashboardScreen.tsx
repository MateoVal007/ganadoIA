import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { AsyncState } from '../../components/ui/AsyncState';
import { MetricTile } from '../../components/ui/MetricTile';
import { CreditCard, Sparkles, Users, WalletCards } from 'lucide-react-native';
import { text, num, money } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

export function AdminDashboardScreen() {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useAdminData();
  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  const active =
    data?.subscriptions.filter((s) => ['ACTIVE', 'TRIAL'].includes(text(s.status))).length ?? 0;
  const trials = data?.subscriptions.filter((s) => s.status === 'TRIAL').length ?? 0;
  const income =
    data?.payments
      .filter((p) => p.status === 'APPROVED')
      .reduce((sum, p) => sum + num(p.amountUsd), 0) ?? 0;

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.metrics}>
              <MetricTile label="Total clientes" icon={Users} value={data.clients.length} />
              <MetricTile label="Suscripciones activas" icon={CreditCard} value={active} />
              <MetricTile label="Pruebas gratuitas" icon={Sparkles} value={trials} />
              <MetricTile
                label="Ingresos aprobados"
                icon={WalletCards}
                value={money(income, 'USD')}
              />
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
              {!data.clients.length && (
                <Text style={styles.rowMeta}>Sin clientes registrados.</Text>
              )}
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

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    metrics: { ...ui.metrics, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    rowPrimary: { fontSize: 14, fontWeight: '700', color: colors.text },
    rowMeta: { fontSize: 12, color: colors.muted },
    track: {
      height: 6,
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    trackFill: { height: '100%', backgroundColor: colors.green600 },
  });
