import { Image, ScrollView, Text, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  HeartPulse,
  MapPinned,
  type LucideIcon,
} from 'lucide-react-native';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { Button } from '../../components/ui/Button';
import { BrandMark } from '../../components/ui/BrandMark';
import { colors, radius, shadow, spacing } from '../../theme/tokens';
import { ui } from '../../theme/ui';
import { typography } from '../../theme/typography';
import hero from '../../../assets/brand/cattle-hero.jpg';

type Props = NativeStackScreenProps<AuthStackParamList, 'Landing'>;

const services: ReadonlyArray<readonly [LucideIcon, string, string]> = [
  [HeartPulse, 'Salud veterinaria', 'Vacunaciones, tratamientos y alertas sanitarias organizadas por animal.'],
  [BarChart3, 'Decisiones con datos', 'Finanzas, pesajes e indicadores del rancho en paneles fáciles de interpretar.'],
  [MapPinned, 'Operación centralizada', 'Control de ranchos, zonas, inventario, alimentación y movimientos en un solo lugar.'],
  [Bot, 'Asistente ganadero IA', 'Consulta la información registrada y obtén respuestas útiles para tu operación.'],
];

const benefits = [
  'Historial completo del ganado',
  'Reportes y estadísticas actualizadas',
  'Roles y permisos por colaborador',
  'Soporte integrado',
];

export function LandingScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={ui.page} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandMark size={38} />

        <View style={styles.hero}>
          <Text style={typography.display}>Tu rancho, organizado y bajo control.</Text>
          <Text style={styles.lead}>
            Administra ganado, sanidad, alimentación, inventario y finanzas con información clara
            para tomar mejores decisiones.
          </Text>
          <View style={styles.actions}>
            <Button
              label="Probar 10 días gratis"
              icon={ArrowRight}
              onPress={() => navigation.navigate('Plans')}
            />
            <Button
              label="Ya tengo una cuenta"
              variant="secondary"
              onPress={() => navigation.navigate('Login')}
            />
          </View>
          <View style={styles.trust}>
            {['Sin tarjeta para comenzar', 'Información centralizada'].map((item) => (
              <View key={item} style={styles.trustItem}>
                <CheckCircle2 size={15} color={colors.green600} />
                <Text style={styles.trustText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.visual}>
          <Image
            source={hero}
            style={styles.heroImage}
            resizeMode="cover"
            accessibilityLabel="Vaca Holstein con caravana pastando en un potrero"
          />
          <View style={styles.floating}>
            <View style={ui.iconTile}>
              <HeartPulse size={18} color={colors.green700} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.floatingTitle}>Sanidad al día</Text>
              <Text style={styles.floatingCopy}>Alertas y tratamientos centralizados</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={typography.h1}>Herramientas para cada área del rancho</Text>
          <Text style={typography.muted}>
            Una plataforma diseñada para propietarios, socios, veterinarios y colaboradores de
            campo.
          </Text>
          <View style={styles.serviceList}>
            {services.map(([Icon, title, copy]) => (
              <View key={title} style={styles.serviceRow}>
                <View style={styles.serviceIcon}>
                  <Icon size={20} color={colors.green700} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={typography.h2}>{title}</Text>
                  <Text style={typography.muted}>{copy}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={typography.h1}>Menos tareas dispersas. Más visibilidad.</Text>
          <View style={styles.benefits}>
            {benefits.map((benefit) => (
              <View key={benefit} style={styles.benefit}>
                <CheckCircle2 size={20} color={colors.green600} />
                <Text style={styles.benefitText}>{benefit}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.cta}>
          <Text style={styles.ctaTitle}>Digitaliza tu operación ganadera</Text>
          <Text style={styles.ctaCopy}>
            Configura tu primer rancho y prueba las herramientas durante 10 días.
          </Text>
          <Button
            label="Ver planes"
            variant="secondary"
            icon={ArrowRight}
            onPress={() => navigation.navigate('Plans')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { ...ui.authContent, paddingTop: spacing.s4, gap: spacing.s6 },
  hero: { gap: spacing.s4 },
  lead: { fontSize: 16, lineHeight: 25, color: colors.muted },
  actions: { gap: spacing.s3, marginTop: spacing.s1 },
  trust: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2, columnGap: spacing.s4 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { fontSize: 13, color: colors.muted },
  visual: { borderRadius: radius.xl, ...shadow.md },
  heroImage: { width: '100%', aspectRatio: 4 / 3.4, borderRadius: radius.xl },
  floating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    marginTop: -36,
    marginHorizontal: spacing.s3,
    padding: spacing.s3,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.lg,
  },
  floatingTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  floatingCopy: { fontSize: 13, color: colors.muted },
  section: { gap: spacing.s3 },
  serviceList: { marginTop: spacing.s2 },
  serviceRow: {
    flexDirection: 'row',
    gap: spacing.s4,
    paddingVertical: spacing.s4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  serviceIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.green50,
  },
  benefits: { gap: spacing.s2, marginTop: spacing.s1 },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    minHeight: 56,
    paddingHorizontal: spacing.s4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  benefitText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  cta: {
    gap: spacing.s3,
    padding: spacing.s5,
    borderRadius: radius.xl,
    backgroundColor: colors.green950,
  },
  ctaTitle: { ...typography.h1, color: '#ffffff' },
  ctaCopy: { fontSize: 15, lineHeight: 22, color: 'rgba(226, 240, 232, 0.8)' },
});
