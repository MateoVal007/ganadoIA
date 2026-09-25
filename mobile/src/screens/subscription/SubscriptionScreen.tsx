import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { commerceApi, type PlanRow } from '../../services/commerce/commerce.api';
import { subscriptionApi } from '../../services/owner/subscription.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money, formatDate } from '../../utils/format';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

export function SubscriptionScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { token } = useAuth();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [changingCode, setChangingCode] = useState<string | null>(null);

  useEffect(() => {
    commerceApi
      .plans(text(data?.context?.country, 'Bolivia'))
      .then(setPlans)
      .catch(() => {});
  }, [data?.context?.country]);

  const subscription = data?.subscription;
  const limits = useMemo(() => {
    const raw = subscription?.limits;
    return (typeof raw === 'string' ? JSON.parse(raw) : (raw ?? {})) as Record<string, number>;
  }, [subscription]);

  const collaboratorsUsed = data
    ? Math.max(0, data.collaborators.filter((c) => text(c.role) !== 'Propietario').length)
    : 0;

  const usages: Array<[string, number, number]> = data
  ? [
      ['Animales', data.animals.length, limits.ANIMALS ?? 0],
      ['Colaboradores', collaboratorsUsed, limits.MEMBERS ?? 0],
      ['Ranchos', data.ranches.length, limits.RANCHES ?? 0],
    ]
  : [];

  const choosePlan = (plan: PlanRow) => {
    if (!token || !data) return;
    Alert.alert('Cambiar plan', `¿Confirmas el cambio al plan ${plan.name} (pago mensual)?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Confirmar',
        onPress: async () => {
          setChangingCode(plan.code);
          try {
            const result = await subscriptionApi.changePlan(
              token,
              plan.code.toUpperCase(),
              'MONTHLY',
              num(data.context?.ranchId),
            );
            Alert.alert('Listo', result.message);
            reload();
          } catch (caught) {
            Alert.alert('Error', getFormError(caught));
          } finally {
            setChangingCode(null);
          }
        },
      },
    ]);
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {subscription ? (
              <>
                <View style={styles.metrics}>
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>PLAN ACTUAL</Text>
                    <Text style={styles.metricValue}>{text(subscription.plan)}</Text>
                  </Card>
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>ESTADO</Text>
                    <Text style={styles.metricValue}>{text(subscription.status)}</Text>
                  </Card>
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>FECHA FINAL</Text>
                    <Text style={styles.metricValue}>{formatDate(subscription.endDate)}</Text>
                  </Card>
                </View>

                <Card>
                  <Text style={typography.h2}>Uso de límites del plan</Text>
                  {usages.map(([label, used, limit]) => {
                    const ratio =
                      limit < 0 ? (used ? 0.2 : 0) : limit ? Math.min(1, used / limit) : 0;
                    return (
                      <View key={label} style={styles.usageRow}>
                        <View style={styles.usageHeader}>
                          <Text style={styles.usageLabel}>{label}</Text>
                          <Text style={styles.usageValue}>
                            {used} / {limit < 0 ? 'Sin límite' : limit}
                          </Text>
                        </View>
                        <View style={styles.track}>
                          <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
                        </View>
                      </View>
                    );
                  })}
                </Card>
              </>
            ) : (
              <Text style={styles.emptyText}>
                No existe una suscripción activa para la organización.
              </Text>
            )}

            <Text style={typography.h2}>Planes disponibles</Text>
            {plans.map((plan) => {
              const isCurrent = text(subscription?.planCode) === plan.code.toUpperCase();
              return (
                <Card key={plan.code} style={styles.planCard}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planPrice}>{money(plan.price, plan.currency)} / mes</Text>
                  <Text style={styles.planMeta}>{plan.description}</Text>
                  {Object.entries(plan.limits ?? {}).map(([key, value]) => (
                    <Text key={key} style={styles.planMeta}>
                      {key}: {Number(value) < 0 ? 'Sin límite' : value}
                    </Text>
                  ))}
                  <Button
                    label={
                      isCurrent
                        ? 'Plan actual'
                        : changingCode === plan.code
                          ? 'Cambiando…'
                          : 'Elegir este plan'
                    }
                    variant={isCurrent ? 'secondary' : 'primary'}
                    disabled={isCurrent || changingCode === plan.code}
                    onPress={() => choosePlan(plan)}
                  />
                </Card>
              );
            })}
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
  metricCard: { flexBasis: '31%', flexGrow: 1 },
  metricLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  metricValue: { fontSize: 16, fontWeight: '700', color: colors.green700, marginTop: spacing.s1 },
  usageRow: { marginTop: spacing.s3, gap: spacing.s1 },
  usageHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  usageLabel: { fontSize: 14, color: colors.text, fontWeight: '600' },
  usageValue: { fontSize: 14, color: colors.muted },
  track: { height: 8, borderRadius: 99, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  trackFill: { height: '100%', backgroundColor: colors.green600 },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  planCard: { gap: spacing.s1 },
  planName: { fontSize: 16, fontWeight: '700', color: colors.text },
  planPrice: { fontSize: 18, fontWeight: '700', color: colors.green700 },
  planMeta: { fontSize: 13, color: colors.muted },
});