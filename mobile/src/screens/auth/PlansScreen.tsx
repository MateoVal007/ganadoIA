import { useEffect, useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AsyncState } from '../../components/ui/AsyncState';
import { commerceApi, type PlanRow } from '../../services/commerce/commerce.api';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'Plans'>;
type Status = 'loading' | 'empty' | 'error' | 'success';

export function PlansScreen({ navigation }: Props) {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [status, setStatus] = useState<Status>('loading');

  const load = () => {
    setStatus('loading');
    commerceApi
      .plans('Bolivia')
      .then((rows) => {
        setPlans(rows);
        setStatus(rows.length ? 'success' : 'empty');
      })
      .catch(() => setStatus('error'));
  };

  useEffect(load, []);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={typography.h1}>Elige el plan para tu rancho</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        Comienza con 10 días gratis. El pago mostrado durante esta etapa es una simulación.
      </Text>
      <AsyncState
        status={status}
        emptyMessage="No hay planes disponibles por ahora."
        errorMessage="No se pudieron cargar los planes."
        onRetry={load}
      >
        <View style={{ gap: spacing.s3 }}>
          {plans.map((plan) => (
            <Card key={plan.code}>
              <Text style={typography.h2}>{plan.name}</Text>
              <Text style={[typography.body, { color: colors.muted }]}>{plan.description}</Text>
              <Text style={styles.price}>
                {plan.currency} {plan.price}/mes
              </Text>
              <Button
                label="Iniciar prueba gratuita"
                onPress={() =>
                  navigation.navigate('Register', { planId: plan.code, planName: plan.name })
                }
              />
            </Card>
          ))}
        </View>
      </AsyncState>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s5, gap: spacing.s4 },
  price: { fontSize: 20, fontWeight: '700', color: colors.green700, marginVertical: spacing.s2 },
});