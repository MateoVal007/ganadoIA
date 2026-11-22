import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { authApi } from '../../controllers/auth.controller';
import { getFormError } from '../../models/api-error.model';
import { radius, spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Payment'>;

export function PaymentScreen({ route, navigation }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { buyer, planName } = route.params;
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const pay = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const result = await authApi.register(buyer);
      setNotice({
        kind: 'success',
        message: result.message || 'Cuenta creada. Revisa tu correo para obtener tus credenciales.',
      });
    } catch (error) {
      setNotice({ kind: 'error', message: getFormError(error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.h1}>Prueba {planName} gratis</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        20 días sin cobro · sin tarjeta para comenzar
      </Text>
      {notice ? (
        <Notice kind={notice.kind} message={notice.message} />
      ) : (
        <View style={styles.steps}>
          {[
            'Crea y verifica tu cuenta con el correo que registraste.',
            'Configura tu rancho y usa todas las funciones del plan durante la prueba.',
            'Al terminar los 20 días, paga el plan con tarjeta para seguir usando GanadoIA. Si no pagas en los 30 días siguientes, se eliminan los datos de tu cuenta.',
          ].map((step, index) => (
            <View key={step} style={styles.step}>
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      )}
      {!notice || notice.kind === 'error' ? (
        <Button label="Crear cuenta y empezar la prueba" loading={loading} onPress={pay} />
      ) : (
        <Button
          label="Ir a iniciar sesión"
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })}
        />
      )}
    </ScrollView>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.authContent },
    steps: { gap: spacing.s3 },
    step: {
      flexDirection: 'row',
      gap: spacing.s3,
      padding: spacing.s4,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    stepNumber: {
      width: 26,
      height: 26,
      borderRadius: 13,
      overflow: 'hidden',
      textAlign: 'center',
      lineHeight: 26,
      fontWeight: '700',
      color: colors.green800,
      backgroundColor: colors.green50,
    },
    stepText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.text },
  });
