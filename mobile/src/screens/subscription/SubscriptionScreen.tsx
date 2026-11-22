import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { ExternalLink, Globe } from 'lucide-react-native';
import { BillingPanel } from './BillingPanel';
import { useOwnerData } from '../../context/OwnerDataContext';
import { type PlanRow } from '../../models/commerce.model';
import { commerceApi } from '../../controllers/commerce.controller';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AsyncState } from '../../components/ui/AsyncState';
import { PlanCard, describeLimits } from '../../components/ui/PlanCard';
import { text, money, formatDate } from '../../utils/format';
import { openWeb, webUrl } from '../../config/web';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

const statusLabels: Record<string, string> = {
  ACTIVE: 'Activo',
  PAYMENT_PENDING: 'Pago pendiente',
  PAYMENT_FAILED: 'Pago rechazado',
  EXPIRED: 'Vencido',
  SUSPENDED: 'Suspendido',
  CANCELLED: 'Cancelado',
};

/**
 * Mi Suscripción en el teléfono es solo de consulta: muestra el plan, los límites y los planes
 * como referencia. Pagar, cambiar de plan o cancelar se hace únicamente en la página web.
 */
export function SubscriptionScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const [plans, setPlans] = useState<PlanRow[]>([]);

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
                    <Text
                      style={styles.metricValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}
                    >
                      {text(subscription.plan)}
                    </Text>
                  </Card>
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>ESTADO</Text>
                    <Text
                      style={styles.metricValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}
                    >
                      {text(subscription.status) === 'TRIAL'
                        ? 'Prueba gratuita'
                        : (statusLabels[text(subscription.status)] ?? text(subscription.status))}
                    </Text>
                  </Card>
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>
                      {text(subscription.status) === 'TRIAL' ? 'FIN DE LA PRUEBA' : 'FECHA FINAL'}
                    </Text>
                    <Text
                      style={styles.metricValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}
                    >
                      {formatDate(subscription.endDate)}
                    </Text>
                  </Card>
                </View>

                <BillingPanel />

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
            <View style={styles.webNotice}>
              <View style={styles.webNoticeRow}>
                <Globe size={18} color={colors.green700} />
                <Text style={styles.webNoticeTitle}>Los planes se gestionan en la web</Text>
              </View>
              <Text style={styles.webNoticeBody}>
                Aquí verás los planes como referencia. Para contratar, cambiar, pagar o cancelar tu
                plan ingresa a GanadoIA desde la página web ({webUrl.replace('https://', '')}).
              </Text>
              <Button
                icon={ExternalLink}
                label="Gestionar mi plan en la web"
                onPress={() => void openWeb('/propietario/suscripcion')}
              />
            </View>
            {plans.map((plan, index) => {
              const isCurrent =
                text(subscription?.planCode) === plan.code.toUpperCase() &&
                text(subscription?.status) !== 'TRIAL';
              return (
                <PlanCard
                  key={plan.code}
                  index={index}
                  code={plan.code}
                  name={plan.name}
                  description={plan.description}
                  color={plan.cardColor}
                  metallic={plan.cardMetallic == null ? null : Boolean(plan.cardMetallic)}
                  price={`US$ ${Number(plan.priceUsd ?? plan.price).toFixed(2)}`}
                  priceNote={`USD por mes · ≈ ${money(plan.price, plan.currency)} referencial`}
                  features={describeLimits(plan.limits)}
                  badge={isCurrent ? 'Plan actual' : plan.popular ? 'Más popular' : undefined}
                />
              );
            })}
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
    metricCard: { ...ui.metricCard, flexBasis: '45%', flexGrow: 1, minWidth: 140 },
    metricLabel: ui.metricLabel,
    metricValue: ui.metricValue,
    usageRow: { marginTop: spacing.s3, gap: spacing.s1 },
    usageHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    usageLabel: { fontSize: 14, color: colors.text, fontWeight: '600' },
    usageValue: { fontSize: 14, color: colors.muted },
    track: {
      height: 8,
      borderRadius: 99,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    trackFill: { height: '100%', backgroundColor: colors.green600 },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
    webNotice: {
      gap: spacing.s3,
      padding: spacing.s4,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.softBorder,
      backgroundColor: colors.softBg,
    },
    webNoticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
    webNoticeTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    webNoticeBody: { fontSize: 14, lineHeight: 20, color: colors.muted },
  });
