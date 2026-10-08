import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CreditCard } from 'lucide-react-native';
import { billingApi, type BillingStatus } from '../../services/billing/billing.api';
import { getFormError } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { formatDate } from '../../utils/format';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

/** Panel "Método de pago" de Mi Suscripción, igual que en la web. */
export function BillingPanel({ onPayNow }: { onPayNow: () => void }) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token } = useAuth();
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    billingApi
      .status(token)
      .then(setBilling)
      .catch(() => setBilling(null));
  }, [token]);

  if (!billing?.enabled) return null;

  const openPortal = async () => {
    if (!token) return;
    setOpening(true);
    setError('');
    try {
      await Linking.openURL((await billingApi.portal(token)).url);
    } catch (caught) {
      setError(getFormError(caught));
    } finally {
      setOpening(false);
    }
  };

  const warning =
    billing.status === 'past_due'
      ? {
          title: 'No pudimos cobrar tu suscripción',
          body: 'Actualiza tu tarjeta para evitar la suspensión del servicio.',
        }
      : billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod
        ? {
            title: 'Estás usando la prueba gratuita',
            body: `Tu prueba termina el ${formatDate(billing.endDate)}. Desde ese día deberás pagar tu plan para seguir usando GanadoIA.`,
          }
        : billing.cancelAtPeriodEnd
          ? {
              title: 'Tu suscripción no se renovará',
              body: `Seguirás teniendo acceso hasta el ${formatDate(billing.endDate)}.`,
            }
          : null;

  return (
    <Card>
      <Text style={typography.h2}>Método de pago</Text>
      {warning && (
        <View style={styles.alert}>
          <AlertTriangle size={17} color={colors.amberText} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.alertTitle}>{warning.title}</Text>
            <Text style={styles.alertBody}>{warning.body}</Text>
          </View>
        </View>
      )}
      {error !== '' && <Text style={styles.muted}>{error}</Text>}
      <Text style={styles.muted}>
        {billing.card
          ? `Tarjeta ${billing.card.brand.toUpperCase()} terminada en ${billing.card.last4}. Los cobros se realizan en USD.`
          : billing.hasPaymentMethod
            ? 'Método de pago registrado. Los cobros se realizan en USD.'
            : 'Aún no registraste un método de pago.'}
      </Text>
      {billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod && (
        <Button icon={CreditCard} label="Pagar mi plan ahora" onPress={onPayNow} />
      )}
      {billing.hasCustomer && (
        <Button
          variant="secondary"
          label={opening ? 'Abriendo…' : 'Administrar pagos y facturas'}
          loading={opening}
          onPress={() => void openPortal()}
        />
      )}
    </Card>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    alert: {
      flexDirection: 'row',
      gap: spacing.s2,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.amberBorder,
      backgroundColor: colors.amberSurface,
    },
    alertTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
    alertBody: { fontSize: 13, color: colors.muted, lineHeight: 18 },
    muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  });
