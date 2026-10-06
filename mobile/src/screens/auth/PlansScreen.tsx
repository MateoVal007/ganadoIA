import { useEffect, useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { Button } from '../../components/ui/Button';
import { PlanCard, describeLimits } from '../../components/ui/PlanCard';
import { money } from '../../utils/format';
import { AsyncState } from '../../components/ui/AsyncState';
import { commerceApi, type PlanRow } from '../../services/commerce/commerce.api';
import { spacing } from '../../theme/tokens';
import { ui } from '../../theme/ui';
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
      <View style={styles.intro}>
        <Text style={typography.display}>Elige el plan para tu rancho</Text>
        <Text style={typography.muted}>
          Comienza con 10 días gratis. El pago mostrado durante esta etapa es una simulación.
        </Text>
      </View>
      <AsyncState
        status={status}
        emptyMessage="No hay planes disponibles por ahora."
        errorMessage="No se pudieron cargar los planes."
        onRetry={load}
      >
        <View style={{ gap: spacing.s4 }}>
          {plans.map((plan, index) => (
            <PlanCard
              key={plan.code}
              index={index}
              code={plan.code}
              name={plan.name}
              description={plan.description}
              price={money(plan.price, plan.currency)}
              features={describeLimits(plan.limits)}
              badge={plan.popular ? 'Más popular' : undefined}
            >
              <Button
                label="Iniciar prueba gratuita"
                variant="secondary"
                onPress={() =>
                  navigation.navigate('Register', { planId: plan.code, planName: plan.name })
                }
              />
            </PlanCard>
          ))}
        </View>
      </AsyncState>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: ui.page,
  content: { ...ui.authContent },
  intro: { gap: spacing.s2, marginBottom: spacing.s2 },
});