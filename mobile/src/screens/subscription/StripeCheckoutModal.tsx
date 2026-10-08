import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as Clipboard from 'expo-clipboard';
import { Check, ChevronDown, Copy, CreditCard, Lock, ShieldCheck, X } from 'lucide-react-native';
import { billingApi } from '../../services/billing/billing.api';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/AppAlert';
import { radius, spacing } from '../../theme/tokens';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';

// Tarjeta pública de prueba de Stripe: solo funciona con claves de prueba, nunca cobra dinero real.
const TEST_CARD = [
  { key: 'number', label: 'Número de tarjeta', value: '4242 4242 4242 4242' },
  { key: 'expiry', label: 'Vencimiento', value: '12/34' },
  { key: 'cvc', label: 'CVC', value: '123' },
] as const;
type FieldKey = (typeof TEST_CARD)[number]['key'];

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

type Props = {
  url: string;
  checking: boolean;
  onVerify: () => void;
  onClose: () => void;
};

/** Página de pago alojada por Stripe dentro de la app, con la tarjeta de prueba a mano. */
export function StripeCheckoutModal({ url, checking, onVerify, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [testMode, setTestMode] = useState(false);
  const [cardOpen, setCardOpen] = useState(true);
  const [copied, setCopied] = useState<FieldKey | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const progressOpacity = useRef(new Animated.Value(1)).current;
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!url) return;
    billingApi
      .config()
      .then((config) => setTestMode(config.testMode))
      .catch(() => setTestMode(/(^|[/_])test_/.test(url)));
  }, [url]);

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const onLoadProgress = (value: number) => {
    Animated.timing(progress, {
      toValue: value,
      duration: 200,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
    Animated.timing(progressOpacity, {
      toValue: value >= 1 ? 0 : 1,
      duration: value >= 1 ? 250 : 0,
      delay: value >= 1 ? 150 : 0,
      useNativeDriver: true,
    }).start();
  };

  const copy = async (key: FieldKey, value: string) => {
    await Clipboard.setStringAsync(value.replace(/\s/g, ''));
    setCopied(key);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(null), 1600);
  };

  const toggleCard = () => {
    LayoutAnimation.configureNext(
      LayoutAnimation.create(
        200,
        LayoutAnimation.Types.easeOut,
        LayoutAnimation.Properties.opacity,
      ),
    );
    setCardOpen((open) => !open);
  };

  return (
    <Modal visible={Boolean(url)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar pago"
            hitSlop={8}
            onPress={onClose}
            style={({ pressed }) => [styles.closeButton, pressed && styles.closePressed]}
          >
            <X size={20} color={colors.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Pago seguro</Text>
            <View style={styles.secureRow}>
              <Lock size={12} color={colors.muted} />
              <Text style={styles.secureText}>Procesado por Stripe</Text>
            </View>
          </View>
          {testMode && (
            <View style={styles.testBadge}>
              <Text style={styles.testBadgeText}>MODO PRUEBA</Text>
            </View>
          )}
        </View>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              { opacity: progressOpacity, transform: [{ scaleX: progress }] },
            ]}
          />
        </View>

        {testMode && (
          <View style={styles.testCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: cardOpen }}
              onPress={toggleCard}
              style={styles.testCardHeader}
            >
              <View style={styles.testIcon}>
                <CreditCard size={16} color={colors.amberText} />
              </View>
              <View style={styles.headerText}>
                <Text style={styles.testTitle}>Tarjeta de prueba</Text>
                <Text style={styles.testHint}>
                  {cardOpen
                    ? 'Toca un dato para copiarlo y pégalo en el formulario.'
                    : '4242 4242 4242 4242 · 12/34 · 123'}
                </Text>
              </View>
              <ChevronDown
                size={18}
                color={colors.amberText}
                style={{ transform: [{ rotate: cardOpen ? '180deg' : '0deg' }] }}
              />
            </Pressable>

            {cardOpen && (
              <View style={styles.fields}>
                {TEST_CARD.map((field) => {
                  const done = copied === field.key;
                  return (
                    <Pressable
                      key={field.key}
                      accessibilityRole="button"
                      accessibilityLabel={`Copiar ${field.label}: ${field.value}`}
                      onPress={() => void copy(field.key, field.value)}
                      style={({ pressed }) => [
                        styles.field,
                        field.key === 'number' && styles.fieldWide,
                        done && styles.fieldDone,
                        pressed && styles.fieldPressed,
                      ]}
                    >
                      <View style={styles.headerText}>
                        <Text style={styles.fieldLabel}>{field.label}</Text>
                        <Text
                          style={[styles.fieldValue, field.key === 'number' && styles.fieldNumber]}
                          numberOfLines={1}
                        >
                          {field.value}
                        </Text>
                      </View>
                      {done ? (
                        <Check size={16} color={colors.successText} />
                      ) : (
                        <Copy size={16} color={colors.muted} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <WebView
          source={{ uri: url }}
          style={styles.web}
          javaScriptEnabled
          domStorageEnabled
          onLoadProgress={({ nativeEvent }) => onLoadProgress(nativeEvent.progress)}
          onError={() =>
            Alert.alert(
              'Error',
              'No se pudo cargar Stripe. Revisa tu conexión y vuelve a abrir el pago.',
            )
          }
        />

        <View style={styles.footer}>
          <Text style={styles.footerHint}>
            Cuando Stripe confirme el pago, verifica para activar tu plan.
          </Text>
          <Button
            label="Ya pagué, verificar"
            icon={ShieldCheck}
            loading={checking}
            onPress={onVerify}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = ({ colors, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      paddingHorizontal: spacing.s4,
      paddingVertical: spacing.s3,
      backgroundColor: colors.chrome,
    },
    closeButton: {
      width: 40,
      height: 40,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceMuted,
    },
    closePressed: { transform: [{ scale: 0.94 }], backgroundColor: colors.border },
    headerText: { flex: 1, gap: 2 },
    title: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, color: colors.text },
    secureRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    secureText: { fontSize: 12, color: colors.muted },
    testBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.amberSoft,
      borderWidth: 1,
      borderColor: colors.amberBorder,
    },
    testBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, color: colors.amberText },
    progressTrack: { height: 2, backgroundColor: colors.border, overflow: 'hidden' },
    progressFill: {
      height: '100%',
      backgroundColor: colors.primary,
      transformOrigin: 'left',
    },
    testCard: {
      marginHorizontal: spacing.s4,
      marginTop: spacing.s3,
      marginBottom: spacing.s2,
      padding: spacing.s3,
      gap: spacing.s3,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.amberBorder,
      backgroundColor: colors.amberSurface,
    },
    testCardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.s3 },
    testIcon: {
      width: 32,
      height: 32,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.amberSoft,
    },
    testTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
    testHint: { fontSize: 12, color: colors.muted },
    fields: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    field: {
      flexGrow: 1,
      flexBasis: '40%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s2,
      paddingHorizontal: spacing.s3,
      paddingVertical: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    fieldWide: { flexBasis: '100%' },
    fieldDone: { borderColor: colors.successBorder, backgroundColor: colors.successSoft },
    fieldPressed: { transform: [{ scale: 0.98 }] },
    fieldLabel: { fontSize: 11, fontWeight: '600', color: colors.muted },
    fieldValue: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    fieldNumber: { fontSize: 18, letterSpacing: 1 },
    web: { flex: 1, backgroundColor: colors.surface },
    footer: {
      gap: spacing.s2,
      paddingHorizontal: spacing.s4,
      paddingTop: spacing.s3,
      paddingBottom: spacing.s3,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.chrome,
    },
    footerHint: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  });
