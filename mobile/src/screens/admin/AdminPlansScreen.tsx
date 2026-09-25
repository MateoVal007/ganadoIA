import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useAdminData } from '../../context/AdminDataContext';
import { useAuth } from '../../context/AuthContext';
import { adminApi, type PlanInput } from '../../services/admin/admin.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money } from '../../utils/format';
import { colors, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const blankPlan: PlanInput = {
  code: '',
  name: '',
  description: '',
  monthlyPrice: 0,
  annualPrice: 0,
  currency: 'USD',
  trialDays: 10,
  recommended: false,
  limits: { MEMBERS: 3, RANCHES: 1, ANIMALS: 200, AI_QUERIES: 20 },
};

const limitLabels: Record<keyof PlanInput['limits'], string> = {
  MEMBERS: 'Colaboradores',
  RANCHES: 'Ranchos',
  ANIMALS: 'Animales',
  AI_QUERIES: 'Consultas IA',
};

const parseLimits = (plan: Record<string, unknown>) =>
  (typeof plan.limits === 'string' ? JSON.parse(plan.limits) : (plan.limits ?? {})) as Record<
    string,
    number
  >;

function fromPlan(p: Record<string, unknown>, duplicate = false): PlanInput {
  const l = parseLimits(p);
  return {
    code: duplicate ? `${text(p.code)}_COPIA` : text(p.code),
    name: duplicate ? `${text(p.name)} (copia)` : text(p.name),
    description: text(p.description, ''),
    monthlyPrice: num(p.monthlyPrice),
    annualPrice: num(p.annualPrice),
    currency: 'USD',
    trialDays: num(p.trialDays),
    recommended: Boolean(p.recommended),
    limits: {
      MEMBERS: num(l.MEMBERS),
      RANCHES: num(l.RANCHES),
      ANIMALS: num(l.ANIMALS),
      AI_QUERIES: num(l.AI_QUERIES),
    },
  };
}

export function AdminPlansScreen() {
  const { data, loading, error, reload } = useAdminData();
  const { token } = useAuth();
  const [editing, setEditing] = useState<{ id?: number; input: PlanInput } | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  const submit = async () => {
    if (!token || !editing) return;
    setSaving(true);
    setNotice(null);
    try {
      const result = await adminApi.savePlan(token, editing.input, editing.id);
      setNotice({ kind: 'success', message: result.message });
      setEditing(null);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const archive = (id: number, name: string) => {
    if (!token) return;
    Alert.alert('Archivar plan', `¿Seguro que deseas archivar "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Archivar',
        style: 'destructive',
        onPress: async () => {
          try {
            const result = await adminApi.archivePlan(token, id);
            Alert.alert('Listo', result.message);
            reload();
          } catch (caught) {
            Alert.alert('Error', getFormError(caught));
          }
        },
      },
    ]);
  };

  const setField = (key: keyof PlanInput, value: string | number) => {
    setEditing((current) => (current ? { ...current, input: { ...current.input, [key]: value } } : current));
  };
  const setLimit = (key: keyof PlanInput['limits'], value: number) => {
    setEditing((current) =>
      current
        ? { ...current, input: { ...current.input, limits: { ...current.input.limits, [key]: value } } }
        : current,
    );
  };

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            {data.plans.map((p) => {
              const l = parseLimits(p);
              return (
                <Card key={text(p.id)} style={{ gap: spacing.s2 }}>
                  <View style={styles.header}>
                    <Text style={styles.planName}>{text(p.name)}</Text>
                    <Badge>{text(p.status)}</Badge>
                  </View>
                  <Text style={styles.meta}>{text(p.description)}</Text>
                  <Text style={styles.meta}>
                    Mensual {money(p.monthlyPrice, text(p.currency, 'USD'))} · Anual{' '}
                    {money(p.annualPrice, text(p.currency, 'USD'))}
                  </Text>
                  <Text style={styles.meta}>
                    {num(l.MEMBERS) < 0 ? 'Colaboradores ilimitados' : `${l.MEMBERS} colaboradores`} ·{' '}
                    {num(l.RANCHES) < 0 ? 'Ranchos ilimitados' : `${l.RANCHES} ranchos`}
                  </Text>
                  <Text style={styles.meta}>
                    {num(l.ANIMALS) < 0 ? 'Animales ilimitados' : `${l.ANIMALS} animales`} ·{' '}
                    {num(l.AI_QUERIES) < 0 ? 'Chat IA ilimitado' : `${l.AI_QUERIES} consultas IA/mes`}
                  </Text>
                  <View style={styles.actionsRow}>
                    <Button
                      label="Editar"
                      variant="secondary"
                      onPress={() => setEditing({ id: num(p.id), input: fromPlan(p) })}
                    />
                    <Button
                      label="Duplicar"
                      variant="secondary"
                      onPress={() => setEditing({ input: fromPlan(p, true) })}
                    />
                    <Button
                      label="Archivar"
                      variant="secondary"
                      onPress={() => archive(num(p.id), text(p.name))}
                    />
                  </View>
                </Card>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.fabWrap}>
          <Button label="Crear plan" onPress={() => setEditing({ input: blankPlan })} />
        </View>
      </AsyncState>

      <Modal visible={!!editing} animationType="slide" onRequestClose={() => setEditing(null)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.header}>
            <Text style={typography.h1}>{editing?.id ? 'Editar plan' : 'Crear plan'}</Text>
            <Pressable onPress={() => setEditing(null)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          {editing && (
            <>
              <TextField label="Código" value={editing.input.code} onChangeText={(v) => setField('code', v)} />
              <TextField label="Nombre" value={editing.input.name} onChangeText={(v) => setField('name', v)} />
              <TextField
                label="Descripción"
                value={editing.input.description ?? ''}
                onChangeText={(v) => setField('description', v)}
                multiline
              />
              <TextField
                label="Precio mensual (USD)"
                value={String(editing.input.monthlyPrice)}
                onChangeText={(v) => setField('monthlyPrice', Number(v) || 0)}
                keyboardType="numeric"
              />
              <TextField
                label="Precio anual (USD)"
                value={String(editing.input.annualPrice)}
                onChangeText={(v) => setField('annualPrice', Number(v) || 0)}
                keyboardType="numeric"
              />
              <TextField
                label="Días de prueba"
                value={String(editing.input.trialDays)}
                onChangeText={(v) => setField('trialDays', Number(v) || 0)}
                keyboardType="numeric"
              />
              {(Object.keys(editing.input.limits) as Array<keyof PlanInput['limits']>).map((key) => (
                <TextField
                  key={key}
                  label={limitLabels[key]}
                  value={String(editing.input.limits[key])}
                  onChangeText={(v) => setLimit(key, Number(v) || 0)}
                  keyboardType="numeric"
                />
              ))}
              <Button label={saving ? 'Guardando…' : 'Guardar'} onPress={submit} disabled={saving} />
            </>
          )}
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.s4, gap: spacing.s3, paddingBottom: 100 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planName: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  actionsRow: { flexDirection: 'row', gap: spacing.s2, flexWrap: 'wrap' },
  fabWrap: { position: 'absolute', bottom: spacing.s4, left: spacing.s4, right: spacing.s4 },
  modalPage: { flex: 1, backgroundColor: colors.background },
  modalContent: { padding: spacing.s5, gap: spacing.s4 },
});