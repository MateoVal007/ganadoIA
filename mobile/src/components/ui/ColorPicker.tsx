import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { clampChannel, hexToHsv, hsvToHex, hsvToRgb, type Hsv } from '../../utils/color';
import { radius, spacing } from '../../theme/tokens';
import { useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

// Paleta básica al estilo del editor de colores de Windows / Paint (igual que en la web).
const BASIC_COLORS = [
  '#f28b82',
  '#e53935',
  '#8d4b4b',
  '#a0453f',
  '#3e0a0a',
  '#a7ffff',
  '#6ef7ff',
  '#3b82f6',
  '#1027ff',
  '#0a1a99',
  '#1e3a8a',
  '#0a1580',
  '#fff59d',
  '#ffeb3b',
  '#f4a261',
  '#f28b5b',
  '#7a4a12',
  '#7a7a1a',
  '#8a8af0',
  '#7b2ff7',
  '#3a7fbf',
  '#0a0a4a',
  '#5b1a6b',
  '#3d0a4a',
  '#a7f59a',
  '#a3f04a',
  '#76e34a',
  '#7cf06a',
  '#6ef08f',
  '#8a8a4a',
  '#f29ac2',
  '#f29af0',
  '#e23ff0',
  '#e0367a',
  '#8a8ac2',
  '#7a1a4a',
  '#3b7a1a',
  '#3a7a4a',
  '#3a7a7a',
  '#4a8a8a',
  '#1a3a0a',
  '#1a4a4a',
  '#7a1a7a',
  '#3a1a7a',
  '#000000',
  '#808080',
  '#c0c0c0',
  '#ffffff',
];
const HUES = ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000'];

type Props = { value: string; onChange: (hex: string) => void };

/**
 * Selector de colores táctil: el recuadro elige tono (horizontal) y saturación (vertical),
 * la barra ajusta el brillo y el campo acepta el código exacto.
 */
export function ColorPicker({ value, onChange }: Props) {
  const styles = useThemedStyles(makeStyles);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value) ?? { h: 150, s: 0.7, v: 0.55 });
  const [hexDraft, setHexDraft] = useState(value);
  const spectrumSize = useRef({ width: 1, height: 1 });
  const barWidth = useRef(1);
  const hex = hsvToHex(hsv);

  useEffect(() => {
    if (value.toLowerCase() === hsvToHex(hsv)) return;
    const next = hexToHsv(value);
    if (next) {
      setHsv(next);
      setHexDraft(value);
    }
    // Solo reacciona al valor externo.
  }, [value]);

  const emit = (next: Hsv) => {
    const normalized = {
      h: (next.h + 360) % 360,
      s: clampChannel(next.s, 1),
      v: clampChannel(next.v, 1),
    };
    setHsv(normalized);
    const nextHex = hsvToHex(normalized);
    setHexDraft(nextHex);
    onChange(nextHex);
  };

  const onSpectrum = (event: GestureResponderEvent) => {
    const { width, height } = spectrumSize.current;
    const x = clampChannel(event.nativeEvent.locationX / width, 1);
    const y = clampChannel(event.nativeEvent.locationY / height, 1);
    emit({ ...hsv, h: Math.min(x * 360, 359.9), s: 1 - y });
  };
  const onBar = (event: GestureResponderEvent) =>
    emit({ ...hsv, v: clampChannel(event.nativeEvent.locationX / barWidth.current, 1) });

  // Mientras se arrastra, el gesto no se le cede al ScrollView del formulario.
  const drag = (handler: (event: GestureResponderEvent) => void) => ({
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: handler,
    onResponderMove: handler,
  });

  const [r, g, b] = hsvToRgb(hsv);

  return (
    <View style={styles.picker}>
      <View
        style={styles.spectrum}
        onLayout={(event) => {
          spectrumSize.current = event.nativeEvent.layout;
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Tono y saturación"
        accessibilityValue={{
          text: `Tono ${Math.round(hsv.h)} grados, saturación ${Math.round(hsv.s * 100)} %`,
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          emit({ ...hsv, h: hsv.h + (event.nativeEvent.actionName === 'increment' ? 10 : -10) })
        }
        {...drag(onSpectrum)}
      >
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="hue" x1="0" y1="0" x2="1" y2="0">
              {HUES.map((color, index) => (
                <Stop key={index} offset={index / (HUES.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
            <LinearGradient id="white" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
              <Stop offset="1" stopColor="#ffffff" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#hue)" />
          <Rect width="100%" height="100%" fill="url(#white)" />
        </Svg>
        <View
          pointerEvents="none"
          style={[styles.marker, { left: `${(hsv.h / 360) * 100}%`, top: `${(1 - hsv.s) * 100}%` }]}
        />
      </View>

      <View
        style={styles.bar}
        onLayout={(event) => {
          barWidth.current = event.nativeEvent.layout.width;
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Brillo"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(hsv.v * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          emit({ ...hsv, v: hsv.v + (event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1) })
        }
        {...drag(onBar)}
      >
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="value" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#000000" />
              <Stop offset="1" stopColor={hsvToHex({ ...hsv, v: 1 })} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx="14" fill="url(#value)" />
        </Svg>
        <View pointerEvents="none" style={[styles.thumb, { left: `${hsv.v * 100}%` }]} />
      </View>

      <View style={styles.valueRow}>
        <View style={[styles.swatchPreview, { backgroundColor: hex }]} />
        <TextInput
          style={styles.hexInput}
          value={hexDraft}
          onChangeText={(text) => {
            setHexDraft(text);
            const next = hexToHsv(text);
            if (next && /^#?[0-9a-f]{6}$/i.test(text.trim())) emit(next);
          }}
          onBlur={() => setHexDraft(hex)}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={7}
          accessibilityLabel="Color en hexadecimal"
        />
        <Text style={styles.rgb}>
          R {r} · G {g} · B {b}
        </Text>
      </View>

      <Text style={styles.paletteTitle}>Colores básicos</Text>
      <View style={styles.swatches}>
        {BASIC_COLORS.map((color) => {
          const selected = color === hex;
          return (
            <Pressable
              key={color}
              onPress={() => {
                const next = hexToHsv(color);
                if (next) emit(next);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Usar ${color}`}
              accessibilityState={{ selected }}
              hitSlop={4}
              style={({ pressed }) => [
                styles.swatch,
                { backgroundColor: color },
                selected && styles.swatchSelected,
                pressed && { transform: [{ scale: 0.9 }] },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    picker: { gap: spacing.s3 },
    spectrum: {
      height: 190,
      overflow: 'hidden',
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    marker: {
      position: 'absolute',
      width: 22,
      height: 22,
      marginLeft: -11,
      marginTop: -11,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: '#ffffff',
      shadowColor: '#000',
      shadowOpacity: 0.4,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 3,
    },
    bar: { height: 28, justifyContent: 'center' },
    thumb: {
      position: 'absolute',
      width: 26,
      height: 26,
      marginLeft: -13,
      borderRadius: 13,
      borderWidth: 3,
      borderColor: '#ffffff',
      backgroundColor: '#1d2024',
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 3,
    },
    valueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s3 },
    swatchPreview: {
      width: 44,
      height: 44,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    hexInput: {
      width: 110,
      minHeight: 44,
      paddingHorizontal: spacing.s3,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.sm,
      backgroundColor: colors.surface,
      color: colors.text,
      fontSize: 15,
      fontVariant: ['tabular-nums'],
    },
    rgb: { flex: 1, fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
    paletteTitle: { fontSize: 13, fontWeight: '600', color: colors.text },
    swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    swatch: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: 'rgba(0,0,0,0.18)',
    },
    swatchSelected: { borderWidth: 3, borderColor: colors.green600 },
  });
