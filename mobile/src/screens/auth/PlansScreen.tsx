import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { Button } from '../../components/ui/Button';
import { PlanCard, describeLimits } from '../../components/ui/PlanCard';
import { AsyncState } from '../../components/ui/AsyncState';
import { money } from '../../utils/format';
import { commerceApi, SELECTED_PLAN_KEY, type PlanRow } from '../../services/commerce/commerce.api';
import { spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Plans'>;
type Status = 'loading' | 'empty' | 'error' | 'success';

export function PlansScreen({ navigation }: Props) {
  const { typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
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
          Prueba cualquier plan gratis durante 20 días, sin tarjeta. Los precios y cobros son en
          dólares (USD); el monto en tu moneda es solo referencial.
        </Text>
      </View>
      <AsyncState
        status={status}
        emptyMessage="No hay planes disponibles por ahora."
        errorMessage="No se pudieron cargar los planes."
        onRetry={load}
      >
        <View style={{ gap: spacing.s4 }}>
          {plans.map((plan, index) => {
            const trialDays = Number(plan.trialDays ?? 20);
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
                priceNote={`USD por mes · ≈ ${money(plan.price, plan.currency)} referencial${
                  trialDays > 0 ? ` · ${trialDays} días de prueba gratis` : ''
                }`}
                features={describeLimits(plan.limits)}
                badge={plan.popular ? 'Más popular' : undefined}
              >
                <Button
                  label={trialDays > 0 ? `Probar ${trialDays} días gratis` : `Elegir ${plan.name}`}
                  variant="secondary"
                  onPress={async () => {
                    await AsyncStorage.setItem(SELECTED_PLAN_KEY, plan.code).catch(() => undefined);
                    navigation.navigate('Register', { planId: plan.code, planName: plan.name });
                  }}
                />
              </PlanCard>
            );
          })}
        </View>
      </AsyncState>
    </ScrollView>
  );
}

const makeStyles = ({ ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.authContent },
    intro: { gap: spacing.s2, marginBottom: spacing.s2 },
  });
