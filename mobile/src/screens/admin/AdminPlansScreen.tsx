import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Copy, Pencil, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { useAuth } from '../../context/AuthContext';
import { type PlanInput } from '../../models/admin.model';
import { adminApi } from '../../controllers/admin.controller';
import { getFormError } from '../../models/api-error.model';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { ColorPicker } from '../../components/ui/ColorPicker';
import { PlanCard, describeLimits } from '../../components/ui/PlanCard';
import { DEFAULT_PLAN_COLOR, normalizeHex, planTheme } from '../../utils/plan-theme';
import { text, num } from '../../utils/format';
import { radius, spacing } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

type Row = Record<string, unknown>;

const blankPlan: PlanInput = {
  code: '',
  name: '',
  description: '',
  monthlyPrice: 5,
  annualPrice: 50,
  currency: 'USD',
  trialDays: 20,
  recommended: false,
  cardColor: DEFAULT_PLAN_COLOR,
  cardMetallic: false,
  limits: { MEMBERS: 3, RANCHES: 1, ANIMALS: 200, AI_QUERIES: 20 },
};

const limitLabels: Record<keyof PlanInput['limits'], string> = {
  MEMBERS: 'Colaboradores',
  RANCHES: 'Ranchos',
  ANIMALS: 'Animales',
  AI_QUERIES: 'Consultas IA al mes',
};

const usd = (value: unknown) =>
  `US$ ${Number(value || 0).toLocaleString('es', { minimumFractionDigits: 2 })}`;
// Código estable a partir del nombre: "Plan Ganadero Plus" → PLAN_GANADERO_PLUS.
const codeFromName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
const parseLimits = (plan: Row) =>
  (typeof plan.limits === 'string' ? JSON.parse(plan.limits) : (plan.limits ?? {})) as Record<
    string,
    number
  >;

function fromPlan(plan: Row, duplicate = false): PlanInput {
  const limits = parseLimits(plan);
  const theme = planTheme(
    plan.cardColor as string | null,
    plan.cardMetallic == null ? null : Boolean(plan.cardMetallic),
    text(plan.code),
  );
  return {
    code: duplicate ? `${text(plan.code)}_COPIA` : text(plan.code),
    name: duplicate ? `${text(plan.name)} (copia)` : text(plan.name),
    description: text(plan.description, ''),
    monthlyPrice: num(plan.monthlyPrice),
    annualPrice: num(plan.annualPrice),
    currency: 'USD',
    trialDays: num(plan.trialDays),
    recommended: Boolean(plan.recommended),
    cardColor: normalizeHex(text(plan.cardColor, '')) ?? theme.stops[1] ?? DEFAULT_PLAN_COLOR,
    cardMetallic: theme.metallic,
    limits: {
      MEMBERS: num(limits.MEMBERS),
      RANCHES: num(limits.RANCHES),
      ANIMALS: num(limits.ANIMALS),
      AI_QUERIES: num(limits.AI_QUERIES),
    },
  };
}

export function AdminPlansScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useAdminData();
  const { token } = useAuth();
  const [editing, setEditing] = useState<{
    id?: number;
    input: PlanInput;
    autoCode: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  const update = (patch: Partial<PlanInput>) =>
    setEditing((current) => {
      if (!current) return current;
      const input = { ...current.input, ...patch };
      if (patch.name !== undefined && current.autoCode) input.code = codeFromName(patch.name);
      return { ...current, input, autoCode: patch.code !== undefined ? false : current.autoCode };
    });
  const setLimit = (key: keyof PlanInput['limits'], value: number) =>
    setEditing((current) =>
      current
        ? {
            ...current,
            input: { ...current.input, limits: { ...current.input.limits, [key]: value } },
          }
        : current,
    );

  const submit = async () => {
    if (!token || !editing) return;
    setSaving(true);
    setNotice(null);
    try {
      const result = await adminApi.savePlan(token, editing.input, editing.id);
      setEditing(null);
      Alert.alert('Listo', result.message);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const remove = (plan: Row) => {
    if (!token) return;
    Alert.alert(
      'Eliminar plan',
      `"${text(plan.name)}" dejará de mostrarse en la web y en la app. Si alguna organización lo contrató, se archivará para conservar su historial.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              Alert.alert('Listo', (await adminApi.archivePlan(token, num(plan.id))).message);
              reload();
            } catch (caught) {
              Alert.alert('Error', getFormError(caught));
            }
          },
        },
      ],
    );
  };
  const restore = async (plan: Row) => {
    if (!token) return;
    try {
      Alert.alert('Listo', (await adminApi.restorePlan(token, num(plan.id))).message);
      reload();
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    }
  };

  const preview = editing?.input;

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <Button
              label="Crear plan"
              icon={Plus}
              onPress={() => {
                setNotice(null);
                setEditing({ input: blankPlan, autoCode: true });
              }}
            />
            {data.plans.map((plan, index) => {
              const archived = text(plan.status) !== 'ACTIVE';
              return (
                <View key={text(plan.id)} style={archived && styles.archived}>
                  <PlanCard
                    index={index}
                    code={text(plan.code)}
                    name={text(plan.name)}
                    description={text(plan.description, '')}
                    color={plan.cardColor as string | null}
                    metallic={plan.cardMetallic == null ? null : Boolean(plan.cardMetallic)}
                    badge={archived ? 'Archivado' : plan.recommended ? 'Recomendado' : undefined}
                    price={usd(plan.monthlyPrice)}
                    priceNote={`por mes · ${usd(plan.annualPrice)} al año · ${num(plan.trialDays)} días de prueba`}
                    features={describeLimits(parseLimits(plan))}
                  >
                    <View style={styles.cardActions}>
                      <CardAction
                        icon={Pencil}
                        label="Editar"
                        onPress={() => {
                          setNotice(null);
                          setEditing({ id: num(plan.id), input: fromPlan(plan), autoCode: false });
                        }}
                      />
                      <CardAction
                        icon={Copy}
                        label="Duplicar"
                        onPress={() => {
                          setNotice(null);
                          setEditing({ input: fromPlan(plan, true), autoCode: false });
                        }}
                      />
                      {archived ? (
                        <CardAction
                          icon={RotateCcw}
                          label="Publicar"
                          onPress={() => restore(plan)}
                        />
                      ) : (
                        <CardAction icon={Trash2} label="Eliminar" onPress={() => remove(plan)} />
                      )}
                    </View>
                  </PlanCard>
                </View>
              );
            })}
          </ScrollView>
        )}
      </AsyncState>

      <Modal visible={!!editing} animationType="slide" onRequestClose={() => setEditing(null)}>
        <SafeAreaView style={styles.modalPage} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>{editing?.id ? 'Editar plan' : 'Crear plan'}</Text>
            <Pressable
              onPress={() => setEditing(null)}
              hitSlop={8}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <X size={20} color={colors.muted} />
            </Pressable>
          </View>
          {preview && (
            <ScrollView
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={typography.eyebrow}>VISTA PREVIA</Text>
              <PlanCard
                key={String(preview.cardMetallic)}
                code={preview.code}
                name={preview.name || 'Nombre del plan'}
                description={preview.description || 'Descripción del plan para tus clientes.'}
                color={preview.cardColor}
                metallic={preview.cardMetallic}
                badge={preview.recommended ? 'Más popular' : undefined}
                price={usd(preview.monthlyPrice)}
                priceNote={
                  preview.trialDays > 0
                    ? `por mes · ${preview.trialDays} días de prueba gratis`
                    : 'por mes'
                }
                features={describeLimits(preview.limits)}
              />

              {notice && <Notice kind={notice.kind} message={notice.message} />}

              <Text style={styles.section}>Datos del plan</Text>
              <TextField
                label="Nombre"
                value={preview.name}
                onChangeText={(name) => update({ name })}
              />
              <TextField
                label="Código"
                value={preview.code}
                onChangeText={(code) => update({ code: code.toUpperCase() })}
                autoCapitalize="characters"
                hint="Letras, números y guion bajo."
              />
              <TextField
                label="Descripción"
                value={preview.description ?? ''}
                onChangeText={(description) => update({ description })}
                multiline
              />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <TextField
                    label="Precio mensual (USD)"
                    value={String(preview.monthlyPrice)}
                    onChangeText={(value) =>
                      update({ monthlyPrice: Number(value.replace(',', '.')) || 0 })
                    }
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.flex}>
                  <TextField
                    label="Precio anual (USD)"
                    value={String(preview.annualPrice)}
                    onChangeText={(value) =>
                      update({ annualPrice: Number(value.replace(',', '.')) || 0 })
                    }
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <TextField
                label="Días de prueba gratis"
                value={String(preview.trialDays)}
                onChangeText={(value) => update({ trialDays: Number(value) || 0 })}
                keyboardType="number-pad"
              />
              <ToggleRow
                label="Marcar como recomendado"
                value={preview.recommended}
                onChange={(recommended) => update({ recommended })}
              />

              <Text style={styles.section}>Límites · usa -1 para "sin límite"</Text>
              <View style={styles.limits}>
                {(Object.keys(limitLabels) as Array<keyof PlanInput['limits']>).map((key) => (
                  <View key={key} style={styles.limit}>
                    <TextField
                      label={limitLabels[key]}
                      value={String(preview.limits[key])}
                      onChangeText={(value) => setLimit(key, Number(value) || 0)}
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                ))}
              </View>

              <Text style={styles.section}>Color de la tarjeta</Text>
              <View style={styles.appearance}>
                <ColorPicker
                  value={preview.cardColor}
                  onChange={(cardColor) => update({ cardColor })}
                />
                <ToggleRow
                  icon
                  label="Tarjeta animada metálica"
                  hint="Degradado con brillo que recorre la tarjeta en diagonal, como oro o platino. Apagado, la tarjeta es normal, de un solo tono."
                  value={preview.cardMetallic}
                  onChange={(cardMetallic) => update({ cardMetallic })}
                />
              </View>

              <Button
                label={editing?.id ? 'Guardar cambios' : 'Crear plan'}
                loading={saving}
                onPress={submit}
              />
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function CardAction({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof Pencil;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.cardAction, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <Icon size={15} color={colors.text} />
      <Text style={styles.cardActionText}>{label}</Text>
    </Pressable>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onChange,
  icon,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  icon?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[styles.toggle, value && styles.toggleOn]}
    >
      <View style={styles.flex}>
        <View style={styles.toggleTitle}>
          {icon && <Sparkles size={15} color={colors.green700} />}
          <Text style={styles.toggleLabel}>{label}</Text>
        </View>
        {hint ? <Text style={styles.toggleHint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.green600, false: colors.border }}
        thumbColor="#ffffff"
      />
    </Pressable>
  );
}

const makeStyles = ({ colors, typography, ui }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    archived: { opacity: 0.6 },
    cardActions: { flexDirection: 'row', gap: spacing.s2 },
    cardAction: {
      flex: 1,
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: radius.sm,
      backgroundColor: 'rgba(255,255,255,0.94)',
    },
    cardActionText: { fontSize: 13, fontWeight: '600', color: colors.text },
    modalPage: ui.modalPage,
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.s4,
      paddingVertical: spacing.s3,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    },
    closeButton: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceMuted,
    },
    modalContent: { ...ui.modalContent, gap: spacing.s3 },
    section: { ...typography.h2, marginTop: spacing.s3 },
    row: { flexDirection: 'row', gap: spacing.s3 },
    flex: { flex: 1 },
    limits: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s3 },
    limit: { flexBasis: '46%', flexGrow: 1 },
    appearance: {
      gap: spacing.s4,
      padding: spacing.s4,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    toggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s3,
      padding: spacing.s3,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    toggleOn: { borderColor: colors.green600 },
    toggleTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    toggleLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
    toggleHint: { marginTop: 2, fontSize: 12, lineHeight: 17, color: colors.muted },
  });
