import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TextField } from '../../components/ui/TextField';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { authApi } from '../../services/auth/auth.api';
import { getFormError } from '../../services/api/client';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'Payment'>;

export function PaymentScreen({ route, navigation }: Props) {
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
      <Text style={typography.h1}>Activa tu prueba gratuita</Text>
      <Text style={[typography.body, { color: colors.muted }]}>Pago simulado · Plan {planName}</Text>
      {notice ? (
        <Notice kind={notice.kind} message={notice.message} />
      ) : (
        <Text style={[typography.body, { color: colors.muted }]}>
          Los campos son opcionales para esta simulación.
        </Text>
      )}
      {!notice || notice.kind === 'error' ? (
        <>
          <TextField label="Nombre en la tarjeta" defaultValue={`${buyer.firstName} ${buyer.lastName}`} />
          <TextField label="Número de tarjeta" placeholder="0000 0000 0000 0000" keyboardType="numeric" />
          <View style={{ flexDirection: 'row', gap: spacing.s3 }}>
            <View style={{ flex: 1 }}>
              <TextField label="Vencimiento" placeholder="MM/AA" />
            </View>
            <View style={{ flex: 1 }}>
              <TextField label="CVV" placeholder="123" keyboardType="numeric" />
            </View>
          </View>
          <Button
            label={loading ? 'Procesando…' : 'Simular pago y activar prueba'}
            onPress={pay}
            disabled={loading}
          />
        </>
      ) : (
        <Button
          label="Ir a iniciar sesión"
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s5, gap: spacing.s4 },
});
