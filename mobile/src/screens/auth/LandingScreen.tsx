import { ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { Button } from '../../components/ui/Button';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'Landing'>;

const services = [
  ['Salud veterinaria', 'Vacunaciones, tratamientos y alertas sanitarias organizadas por animal.'],
  ['Decisiones con datos', 'Finanzas, pesajes e indicadores del rancho en paneles fáciles de interpretar.'],
  ['Operación centralizada', 'Control de ranchos, zonas, inventario, alimentación y movimientos en un solo lugar.'],
  ['Asistente ganadero IA', 'Consulta la información registrada y obtén respuestas útiles para tu operación.'],
] as const;

export function LandingScreen({ navigation }: Props) {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>GESTIÓN GANADERA INTELIGENTE</Text>
      <Text style={styles.title}>Tu rancho, organizado y bajo control.</Text>
      <Text style={styles.subtitle}>
        Administra ganado, sanidad, alimentación, inventario y finanzas con información clara para
        tomar mejores decisiones.
      </Text>
      <View style={styles.actions}>
        <Button label="Probar 10 días gratis" onPress={() => navigation.navigate('Plans')} />
        <Button
          label="Ya tengo una cuenta"
          variant="secondary"
          onPress={() => navigation.navigate('Login')}
        />
      </View>
      <View style={styles.services}>
        {services.map(([title, copy]) => (
          <View key={title} style={styles.serviceCard}>
            <Text style={styles.serviceTitle}>{title}</Text>
            <Text style={styles.serviceCopy}>{copy}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s5, gap: spacing.s4 },
  eyebrow: { ...typography.eyebrow, color: colors.green700 },
  title: { ...typography.h1, color: colors.text },
  subtitle: { ...typography.body, color: colors.muted },
  actions: { gap: spacing.s3, marginTop: spacing.s2 },
  services: { gap: spacing.s3, marginTop: spacing.s5 },
  serviceCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s4,
    gap: spacing.s1,
  },
  serviceTitle: { ...typography.h2, color: colors.text },
  serviceCopy: { ...typography.body, color: colors.muted },
});
