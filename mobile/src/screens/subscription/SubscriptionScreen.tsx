import { useEffect, useMemo, useState } from 'react';
import { Modal, ScrollView, Text, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { commerceApi, type PlanRow } from '../../services/commerce/commerce.api';
import { billingApi } from '../../services/billing/billing.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AsyncState } from '../../components/ui/AsyncState';
import { PlanCard, describeLimits } from '../../components/ui/PlanCard';
import { text, money, formatDate } from '../../utils/format';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

export function SubscriptionScreen() {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { token } = useAuth();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [changingCode, setChangingCode] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const choosePendingPayment = async () => {
    if (!token || !pendingCode || changingCode || checking) return;
    setChangingCode(pendingCode);
    try {
      const result = await billingApi.changePlanLink(token, pendingCode.toUpperCase(), 'MONTHLY');
      if (result.status === 'updated') {
        setPendingCode(null);
        reload();
        Alert.alert('Listo', result.message);
      } else {
        setCheckoutUrl(result.url);
      }
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    } finally {
      setChangingCode(null);
    }
  };

  const verifyPayment = async () => {
    if (!token || !pendingCode || checking) return;
    setChecking(true);
    try {
      const result = await billingApi.refresh(token);
      if (result.active && result.planCode?.toUpperCase() === pendingCode.toUpperCase()) {
        setCheckoutUrl('');
        setPendingCode(null);
        reload();
        Alert.alert('Listo', 'Pago confirmado. Tu plan está activo.');
      } else {
        Alert.alert(
          'Pago pendiente',
          'Stripe todavía no confirmó el cambio. Si ya pagaste, espera unos segundos y vuelve a verificar.',
        );
      }
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    } finally {
      setChecking(false);
    }
  };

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
    if (!token || !data || changingCode || pendingCode || checking) return;
    Alert.alert(
      'Cambiar plan',
      `¿Confirmas el cambio al plan ${plan.name} por US$ ${Number(plan.priceUsd ?? plan.price).toFixed(2)} al mes? Stripe cobrará la tarjeta guardada o te pedirá completar el pago. Si ya tienes un plan pagado, calcula la diferencia proporcional. La suscripción se renueva automáticamente.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            setChangingCode(plan.code);
            try {
              const result = await billingApi.changePlanLink(
                token,
                plan.code.toUpperCase(),
                'MONTHLY',
              );
              if (result.status === 'updated') {
                Alert.alert('Listo', result.message);
                reload();
              } else {
                setPendingCode(plan.code);
                setCheckoutUrl(result.url);
              }
            } catch (caught) {
              Alert.alert('Error', getFormError(caught));
            } finally {
              setChangingCode(null);
            }
          },
        },
      ],
    );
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
                      {text(subscription.status)}
                    </Text>
                  </Card>
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>FECHA FINAL</Text>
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
            {pendingCode && (
              <Card>
                <Text style={typography.body}>
                  Completa el pago con tarjeta y verifica para activar el plan.
                </Text>
                <Button
                  label="Ya pagué, verificar"
                  loading={checking}
                  onPress={() => void verifyPayment()}
                />
                <Button
                  label="Volver al pago"
                  variant="secondary"
                  onPress={() => choosePendingPayment()}
                  disabled={checking || Boolean(changingCode)}
                />
              </Card>
            )}
            {plans.map((plan, index) => {
              const isCurrent = text(subscription?.planCode) === plan.code.toUpperCase();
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
                >
                  <Button
                    label={
                      isCurrent
                        ? 'Plan actual'
                        : changingCode === plan.code
                          ? 'Cambiando…'
                          : 'Elegir este plan'
                    }
                    variant="secondary"
                    disabled={
                      isCurrent || Boolean(changingCode) || Boolean(pendingCode) || checking
                    }
                    loading={changingCode === plan.code}
                    onPress={() => choosePlan(plan)}
                  />
                </PlanCard>
              );
            })}
          </ScrollView>
        )}
      </AsyncState>
      <Modal
        visible={Boolean(checkoutUrl)}
        animationType="slide"
        onRequestClose={() => setCheckoutUrl('')}
      >
        <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
          <View style={styles.paymentHeader}>
            <Text style={typography.h2}>Pago seguro con Stripe</Text>
            <Button
              label="Ya pagué, verificar"
              loading={checking}
              onPress={() => void verifyPayment()}
            />
            <Button label="Cerrar" variant="secondary" onPress={() => setCheckoutUrl('')} />
          </View>
          <WebView
            source={{ uri: checkoutUrl }}
            style={{ flex: 1 }}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState
            onError={() =>
              Alert.alert(
                'Error',
                'No se pudo cargar Stripe. Revisa tu conexión y vuelve a abrir el pago.',
              )
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    paymentHeader: { padding: spacing.s3, gap: spacing.s2 },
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
  });
