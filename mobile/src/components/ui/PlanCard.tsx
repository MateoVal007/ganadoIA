import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { radius, spacing } from '../../theme/tokens';

// Materiales de cada plan, iguales a la web: verde, esmeralda, oro y platino.
const materials: Record<string, { stops: string[]; text: string; border: string; metal: boolean }> = {
  basic: { stops: ['#194b37', '#102d23', '#0b2119'], text: '#f3fbf6', border: '#285743', metal: false },
  standard: { stops: ['#1f9d62', '#117649', '#0b4f34'], text: '#ffffff', border: '#59d193', metal: false },
  premium: {
    stops: ['#5b410d', '#a87918', '#efd778', '#b98520', '#6b4b0e'],
    text: '#211805',
    border: '#efd778',
    metal: true,
  },
  platinum: {
    stops: ['#303a42', '#7f8c96', '#e3e8eb', '#a9b3ba', '#525e67'],
    text: '#111b20',
    border: '#dfe6ea',
    metal: true,
  },
};

const limitLabels: Record<string, [string, string, string]> = {
  ANIMALS: ['animal', 'animales', 'Animales sin límite'],
  MEMBERS: ['colaborador', 'colaboradores', 'Colaboradores sin límite'],
  RANCHES: ['rancho', 'ranchos', 'Ranchos sin límite'],
  AI_QUERIES: ['consulta IA al mes', 'consultas IA al mes', 'Chat IA sin límite'],
};

// Convierte los límites del plan (ANIMALS: 200) en texto legible (200 animales).
export function describeLimits(limits: Record<string, unknown> | undefined) {
  return Object.entries(limits ?? {}).map(([key, raw]) => {
    const value = Number(raw);
    const label = limitLabels[key];
    if (!label) return `${key}: ${value < 0 ? 'Sin límite' : value}`;
    if (value < 0) return label[2];
    return `${value.toLocaleString('es')} ${value === 1 ? label[0] : label[1]}`;
  });
}

type Props = {
  code: string;
  name: string;
  description?: string;
  price: string;
  features: string[];
  badge?: string;
  index?: number;
  children?: React.ReactNode;
};

export function PlanCard({ code, name, description, price, features, badge, index = 0, children }: Props) {
  const material = materials[code.toLowerCase()] ?? materials.basic!;
  const [width, setWidth] = useState(0);
  const sweep = useRef(new Animated.Value(0)).current;

  // Reflejo diagonal que cruza la tarjeta cada pocos segundos, escalonado por posición.
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.delay(index * 450),
          Animated.timing(sweep, {
            toValue: 1,
            duration: 2200,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.delay(4800 - index * 450),
          Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [index, sweep]);

  const translateX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-width, width * 1.4] });
  const gradientId = `plan-${code}`;
  const strength = material.metal ? 0.42 : 0.22;

  return (
    <View
      style={[styles.card, { borderColor: material.border }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            {material.stops.map((color, stop) => (
              <Stop
                key={color + stop}
                offset={stop / (material.stops.length - 1)}
                stopColor={color}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>
      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[styles.sheen, { width: width * 0.5, transform: [{ translateX }, { rotate: '18deg' }] }]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={`${gradientId}-sheen`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                <Stop offset="0.5" stopColor="#ffffff" stopOpacity={strength} />
                <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${gradientId}-sheen)`} />
          </Svg>
        </Animated.View>
      )}

      <View style={styles.body}>
        <View style={styles.header}>
          <Text style={[styles.name, { color: material.text }]}>{name}</Text>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        {description ? (
          <Text style={[styles.description, { color: material.text }]}>{description}</Text>
        ) : null}
        <View style={[styles.priceRow, { borderBottomColor: `${material.text}30` }]}>
          <Text style={[styles.price, { color: material.text }]}>{price}</Text>
          <Text style={[styles.period, { color: material.text }]}>por mes</Text>
        </View>
        <View style={styles.features}>
          {features.map((feature) => (
            <View key={feature} style={styles.feature}>
              <Check size={16} color={material.text} />
              <Text style={[styles.featureText, { color: material.text }]}>{feature}</Text>
            </View>
          ))}
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: radius.xl,
    shadowColor: '#0a3725',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  sheen: { position: 'absolute', top: -60, bottom: -60, left: 0 },
  body: { gap: spacing.s3, padding: spacing.s5 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s2 },
  name: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.xs, backgroundColor: 'rgba(255,255,255,0.92)' },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#0d4430' },
  description: { fontSize: 14, lineHeight: 20, opacity: 0.88 },
  priceRow: { gap: 2, paddingBottom: spacing.s3, borderBottomWidth: StyleSheet.hairlineWidth },
  price: { fontSize: 30, fontWeight: '700', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  period: { fontSize: 13, opacity: 0.8 },
  features: { gap: spacing.s2 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
  featureText: { flex: 1, fontSize: 14 },
});
