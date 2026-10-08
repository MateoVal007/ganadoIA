import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, CreditCard, LogOut, RefreshCw, Trash2, X } from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import { useAuth } from '../../context/AuthContext';
import {
  billingApi,
  type BillingPeriod,
  type SubscriptionAccess,
} from '../../services/billing/billing.api';
import { commerceApi, type PlanRow } from '../../services/commerce/commerce.api';
import { getFormError } from '../../services/api/client';
import { BrandMark } from '../../components/ui/BrandMark';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { PlanCard, describeLimits } from '../../components/ui/PlanCard';
import { Skeleton } from '../../components/ui/AsyncState';
import { radius, spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Plan = PlanRow & { priceUsd?: number; annualPriceUsd?: number };

const usd = (value: unknown) =>
  `US$ ${Number(value).toLocaleString('es', { minimumFractionDigits: 2 })}`;
const longDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

/**
 * Única pantalla para un propietario con la suscripción vencida: pagar (en la página segura de
 * Stripe) o cerrar sesión. Al volver a la app se verifica el pago y se desbloquea el sistema.
 */
export function ExpiredSubscriptionScreen() {
  const { colors, status, typography, ui } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token, user, updateUser, logout } = useAuth();
  const isMember = user?.role !== 'RANCH_OWNER';
  const [access, setAccess] = useState<SubscriptionAccess | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planCode, setPlanCode] = useState('');
  const [period, setPeriod] = useState<BillingPeriod>('MONTHLY');
  const [opening, setOpening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [error, setError] = useState('');
  const awaitingRef = useRef(false);

  const unlock = useCallback(async () => {
    if (user) await updateUser({ ...user, subscriptionLocked: false });
  }, [user, updateUser]);

  useEffect(() => {
    if (!token) return;
    if (isMember) {
      void billingApi
        .access(token)
        .then((state) => {
          setAccess(state);
          if (!state.locked) return unlock();
        })
        .catch((caught) => setError(getFormError(caught)));
      return;
    }
    Promise.all([billingApi.access(token), commerceApi.plans(user?.country ?? 'Bolivia')])
      .then(async ([state, available]) => {
        // Ya renovó (por ejemplo, desde la web): vuelve directo al sistema.
        if (!state.locked) return unlock();
        const paid = (available as Plan[]).filter((plan) => Number(plan.priceUsd) > 0);
        setAccess(state);
        setPlans(paid);
        setPeriod(state.billingPeriod ?? 'MONTHLY');
        setPlanCode(
          paid.some((plan) => plan.code === state.planCode)
            ? String(state.planCode)
            : String(paid[0]?.code ?? ''),
        );
      })
      .catch((caught) => setError(getFormError(caught)));
    // La carga inicial solo depende de la sesión.
  }, [token, isMember]);

  const verify = useCallback(async () => {
    if (!token) return;
    setChecking(true);
    setError('');
    try {
      await billingApi.refresh(token).catch(() => undefined);
      const state = await billingApi.access(token);
      if (!state.locked) {
        awaitingRef.current = false;
        await unlock();
        return;
      }
      setError(
        'Todavía no recibimos el pago. Si ya pagaste, espera unos segundos y vuelve a verificar.',
      );
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setChecking(false);
    }
  }, [token, unlock]);

  // Al volver del navegador de pago se verifica automáticamente.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && awaitingRef.current) void verify();
    });
    return () => subscription.remove();
  }, [verify]);

  const pay = async () => {
    if (!token || !planCode) return;
    setOpening(true);
    setError('');
    try {
      const { url } = await billingApi.renewLink(token, planCode, period);
      awaitingRef.current = true;
      setAwaiting(true);
      setCheckoutUrl(url);
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setOpening(false);
    }
  };

  const plan = plans.find((item) => item.code === planCode);
  const outstanding = access?.outstandingUsd ?? null;
  const expiredOn = longDate(access?.endDate);
  const deletionOn = longDate(access?.deletionDate);
  const amount = outstanding ?? (period === 'ANNUAL' ? plan?.annualPriceUsd : plan?.priceUsd);

  if (isMember) {
    return (
      <SafeAreaView style={ui.page} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <BrandMark size={34} />
          <View style={styles.intro}>
            <Text style={typography.display}>Acceso temporalmente limitado</Text>
            <Text style={typography.muted}>
              La suscripción del rancho debe ser renovada por su propietario. Tu sesión permanece
              guardada y podrás continuar cuando el plan vuelva a estar activo.
            </Text>
          </View>
          <View style={styles.warning} accessibilityRole="alert">
            <AlertTriangle size={18} color={status.warning.fg} />
            <Text style={styles.warningText}>
              Contacta al propietario del rancho para renovar la suscripción.
            </Text>
          </View>
          {error ? <Notice kind="error" message={error} /> : null}
          <Button
            label="Verificar nuevamente"
            icon={RefreshCw}
            loading={checking}
            onPress={() => void verify()}
          />
          <Button
            label="Cerrar sesión"
            variant="secondary"
            icon={LogOut}
            onPress={() => logout()}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={ui.page} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandMark size={34} />
        <View style={styles.intro}>
          <Text style={typography.display}>
            {access?.trialEnded ? 'Tu prueba gratuita terminó' : 'Tu suscripción venció'}
          </Text>
          <Text style={typography.muted}>
            Paga tu plan para volver a usar GanadoIA. Mientras tanto, tus datos siguen guardados y
            tus colaboradores no pueden ingresar.
          </Text>
        </View>

        <View style={styles.warning} accessibilityRole="alert">
          <AlertTriangle size={18} color={status.warning.fg} />
          <Text style={styles.warningText}>
            {access?.trialEnded
              ? `La prueba gratuita del plan ${access.planName ?? ''}`.trim()
              : access?.planName
                ? `El plan ${access.planName}`
                : 'Tu plan'}
            {expiredOn
              ? ` ${access?.trialEnded ? 'terminó' : 'venció'} el ${expiredOn}`
              : ' no tiene un pago vigente'}
            {outstanding ? `. Tienes un cobro pendiente de ${usd(outstanding)}.` : '.'}
          </Text>
        </View>

        {deletionOn ? (
          <View style={styles.danger} accessibilityRole="alert">
            <Trash2 size={18} color={colors.danger} />
            <Text style={styles.dangerText}>
              Si no pagas antes del <Text style={styles.dangerStrong}>{deletionOn}</Text>, se
              eliminará definitivamente toda la información de tu cuenta: ranchos, animales,
              registros y colaboradores.
            </Text>
          </View>
        ) : null}

        {error ? <Notice kind="error" message={error} /> : null}
        {awaiting && !error ? (
          <Notice
            kind="success"
            message="Completa el pago en la página segura de Stripe. Al volver a la app verificaremos tu suscripción."
          />
        ) : null}

        {!access && !error ? <Skeleton /> : null}

        {access && !outstanding && plans.length > 0 && (
          <View style={styles.group}>
            <Text style={styles.label}>Plan</Text>
            <View style={styles.chipRow}>
              {plans.map((item) => (
                <Chip
                  key={item.code}
                  label={item.name}
                  active={item.code === planCode}
                  onPress={() => setPlanCode(item.code)}
                />
              ))}
            </View>
            <Text style={styles.label}>Periodo</Text>
            <View style={styles.chipRow}>
              <Chip
                label="Mensual"
                active={period === 'MONTHLY'}
                onPress={() => setPeriod('MONTHLY')}
              />
              <Chip
                label="Anual"
                active={period === 'ANNUAL'}
                onPress={() => setPeriod('ANNUAL')}
              />
            </View>
          </View>
        )}

        {access && plan && (
          <PlanCard
            code={plan.code}
            name={plan.name}
            description={plan.description}
            color={plan.cardColor}
            metallic={plan.cardMetallic == null ? null : Boolean(plan.cardMetallic)}
            price={usd(amount)}
            priceNote={
              outstanding ? 'cobro pendiente' : period === 'ANNUAL' ? 'por año' : 'por mes'
            }
            features={describeLimits(plan.limits)}
          />
        )}

        {access && (
          <View style={styles.actions}>
            <Button
              label={amount ? `Pagar ${usd(amount)} con tarjeta` : 'Pagar con tarjeta'}
              icon={CreditCard}
              loading={opening}
              disabled={!planCode || checking}
              onPress={pay}
            />
            {awaiting && (
              <Button
                label="Ya pagué, verificar"
                variant="secondary"
                icon={RefreshCw}
                loading={checking}
                onPress={verify}
              />
            )}
            <Text style={styles.small}>
              El cobro se realiza en dólares (USD) y lo procesa Stripe. La suscripción se renueva
              automáticamente.
            </Text>
          </View>
        )}

        <Button
          label="Cerrar sesión"
          variant="ghost"
          icon={LogOut}
          disabled={opening || checking}
          onPress={() => logout({ toLogin: true })}
        />
      </ScrollView>
      <Modal visible={Boolean(checkoutUrl)} animationType="slide" onRequestClose={() => setCheckoutUrl('')}>
        <SafeAreaView style={styles.checkout} edges={['top', 'bottom']}>
          <View style={styles.checkoutHeader}>
            <View style={styles.checkoutTitleWrap}>
              <CreditCard size={20} color={colors.green700} />
              <Text style={styles.checkoutTitle}>Pago seguro con tarjeta</Text>
            </View>
            <Pressable
              onPress={() => setCheckoutUrl('')}
              accessibilityRole="button"
              accessibilityLabel="Cerrar formulario de pago"
              hitSlop={10}
              style={({ pressed }) => [styles.closeButton, pressed && styles.chipPressed]}
            >
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          <WebView
            source={{ uri: checkoutUrl }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState
            onNavigationStateChange={(navigation) => {
              if (!navigation.url.includes('/api/billing/return')) return;
              const paid = navigation.url.includes('estado=pagado');
              setCheckoutUrl('');
              if (paid) void verify();
            }}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && !active && styles.chipPressed,
      ]}
    >
      <Text style={active ? styles.chipTextActive : styles.chipText}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = ({ colors, status, ui }: AppTheme) =>
  StyleSheet.create({
    content: { ...ui.authContent, paddingTop: spacing.s4, gap: spacing.s5 },
    checkout: { flex: 1, backgroundColor: colors.background },
    checkoutHeader: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.s3,
      paddingHorizontal: spacing.s4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    },
    checkoutTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
    checkoutTitle: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.text },
    closeButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
    },
    webview: { flex: 1, backgroundColor: colors.background },
    intro: { gap: spacing.s2 },
    warning: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.s2,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.amberBorder,
      backgroundColor: status.warning.bg,
    },
    danger: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.s2,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    dangerText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.danger },
    dangerStrong: { fontWeight: '700' },
    warningText: { flex: 1, fontSize: 14, lineHeight: 20, color: status.warning.fg },
    group: { gap: spacing.s2 },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2, marginBottom: spacing.s2 },
    chip: {
      minHeight: 44,
      paddingHorizontal: spacing.s4,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
    chipPressed: { backgroundColor: colors.surfaceMuted },
    chipText: { color: colors.text, fontWeight: '600' },
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
    actions: { gap: spacing.s3 },
    small: { fontSize: 12, lineHeight: 18, color: colors.muted },
  });
