import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, ExternalLink } from 'lucide-react-native';
import { type BillingStatus } from '../../models/billing.model';
import { billingApi } from '../../controllers/billing.controller';
import { openWeb } from '../../config/web';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { formatDate } from '../../utils/format';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

/**
 * Panel "Método de pago" de Mi Suscripción. En el teléfono solo informa: pagar o administrar la
 * tarjeta y las facturas se hace en la página web.
 */
export function BillingPanel() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { token } = useAuth();
  const [billing, setBilling] = useState<BillingStatus | null>(null);

  useEffect(() => {
    if (!token) return;
    billingApi
      .status(token)
      .then(setBilling)
      .catch(() => setBilling(null));
  }, [token]);

  if (!billing?.enabled) return null;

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

      <Text style={styles.muted}>
        {billing.card
          ? `Tarjeta ${billing.card.brand.toUpperCase()} terminada en ${billing.card.last4}. Los cobros se realizan en USD.`
          : billing.hasPaymentMethod
            ? 'Método de pago registrado. Los cobros se realizan en USD.'
            : 'Aún no registraste un método de pago.'}
      </Text>
      <Text style={styles.muted}>
        Para pagar tu plan, cambiar la tarjeta, ver facturas o cancelar la suscripción, ingresa a la
        página web.
      </Text>
      <Button
        variant="secondary"
        icon={ExternalLink}
        label={
          billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod
            ? 'Pagar mi plan en la web'
            : 'Administrar pagos en la web'
        }
        onPress={() => void openWeb('/propietario/suscripcion')}
      />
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
