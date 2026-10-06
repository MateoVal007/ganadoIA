import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X, Warehouse } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { ranchesApi, type RanchInput } from '../../services/owner/ranches.api';
import { getFormError } from '../../services/api/client';
import { ranchLocations } from '../../utils/ranch-locations';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { ui } from '../../theme/ui';
import { typography } from '../../theme/typography';
import { accountCountry } from '../../utils/account';

const locations = ranchLocations as unknown as Record<string, Record<string, string[]>>;
const productionTypes = ['Cría', 'Leche', 'Engorde', 'Doble propósito', 'Mixto', 'Otro'];

type FormState = {
  name: string;
  country: string;
  department: string;
  city: string;
  surface: string;
  productionType: string;
};
const emptyForm: FormState = {
  name: '',
  country: 'Bolivia',
  department: '',
  city: '',
  surface: '',
  productionType: 'Engorde',
};

export function RanchesScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canManage = user?.role === 'RANCH_OWNER';
  // Los ranchos solo se registran en el país de la cuenta.
  const country = accountCountry(data?.context, user);
  const limits = useMemo(() => {
    const raw = data?.subscription?.limits;
    return (typeof raw === 'string' ? JSON.parse(raw) : (raw ?? {})) as Record<string, number>;
  }, [data]);
  const limit = Number(limits.RANCHES ?? 0);
  const atLimit = !!data && (limit === 0 || (limit > 0 && data.ranches.length >= limit));

  const departments = Object.keys(locations[form.country] ?? {});
  const cities = locations[form.country]?.[form.department] ?? [];

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, country });
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (ranch: Record<string, unknown>) => {
    setEditingId(num(ranch.ranchId));
    setForm({
      name: text(ranch.ranchName, ''),
      country,
      department: text(ranch.department, ''),
      city: text(ranch.city, ''),
      surface: text(ranch.surface, ''),
      productionType: text(ranch.productionType, 'Engorde'),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token) return;
    if (!form.name.trim()) {
      setNotice({ kind: 'error', message: 'El nombre del rancho es obligatorio.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const input: RanchInput = {
      name: form.name.trim(),
      country: form.country,
      department: form.department || undefined,
      city: form.city || undefined,
      surface: form.surface ? Number(form.surface) : undefined,
      productionType: form.productionType,
    };
    try {
      if (editingId) {
        // Para ranchos, el id del registro y el ranchId de contexto son el mismo rancho.
        await ranchesApi.update(token, editingId, editingId, input);
      } else {
        await ranchesApi.create(token, input);
      }
      setModalOpen(false);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <Card>
              <Text style={styles.limitText}>
                {data.ranches.length} de {limit < 0 ? 'ranchos ilimitados' : `${limit} ranchos`}
              </Text>
              <Text style={styles.limitMeta}>
                {atLimit
                  ? 'Alcanzaste el límite de tu plan. Puedes ampliarlo desde Mi suscripción.'
                  : 'Puedes registrar otro rancho con tu plan actual.'}
              </Text>
            </Card>

            {data.ranches.map((ranch) => (
              <Card key={text(ranch.ranchId)} style={styles.ranchCard}>
                <Warehouse size={20} color={colors.green700} />
                <Text style={styles.ranchName}>{text(ranch.ranchName)}</Text>
                <Text style={styles.ranchMeta}>
                  {[text(ranch.city, ''), text(ranch.department, ''), text(ranch.country, '')]
                    .filter(Boolean)
                    .join(', ')}
                </Text>
                <Text style={styles.ranchMeta}>
                  {text(ranch.productionType, 'Producción no especificada')}
                  {ranch.surface ? ` · ${text(ranch.surface)} ha` : ''}
                </Text>
                {canManage && (
                  <Button
                    label="Editar rancho"
                    variant="secondary"
                    onPress={() => openEdit(ranch)}
                  />
                )}
              </Card>
            ))}
          </ScrollView>
        )}

        {canManage && (
          <View style={styles.fabWrap}>
            <Button label="Registrar rancho" onPress={openCreate} disabled={atLimit} />
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>{editingId ? 'Editar rancho' : 'Registrar rancho'}</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Nombre del rancho"
            value={form.name}
            onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
            maxLength={150}
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>País de la cuenta</Text>
            <View style={styles.chipRow}>
              {Object.keys(locations)
                .filter((item) => item === country)
                .map((country) => (
                  <Pressable
                    key={country}
                    onPress={() => setForm((f) => ({ ...f, country, department: '', city: '' }))}
                    style={[styles.chip, form.country === country && styles.chipActive]}
                  >
                    <Text
                      style={form.country === country ? styles.chipTextActive : styles.chipText}
                    >
                      {country}
                    </Text>
                  </Pressable>
                ))}
            </View>
          </View>
          {departments.length > 0 && (
            <View style={{ gap: spacing.s1 }}>
              <Text style={styles.label}>Departamento, estado o provincia</Text>
              <View style={styles.chipRow}>
                {departments.map((department) => (
                  <Pressable
                    key={department}
                    onPress={() => setForm((f) => ({ ...f, department, city: '' }))}
                    style={[styles.chip, form.department === department && styles.chipActive]}
                  >
                    <Text
                      style={
                        form.department === department ? styles.chipTextActive : styles.chipText
                      }
                    >
                      {department}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {cities.length > 0 && (
            <View style={{ gap: spacing.s1 }}>
              <Text style={styles.label}>Ciudad o municipio</Text>
              <View style={styles.chipRow}>
                {cities.map((city) => (
                  <Pressable
                    key={city}
                    onPress={() => setForm((f) => ({ ...f, city }))}
                    style={[styles.chip, form.city === city && styles.chipActive]}
                  >
                    <Text style={form.city === city ? styles.chipTextActive : styles.chipText}>
                      {city}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          <TextField
            label="Superficie (hectáreas)"
            value={form.surface}
            onChangeText={(v) => setForm((f) => ({ ...f, surface: v }))}
            keyboardType="numeric"
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Tipo de producción</Text>
            <View style={styles.chipRow}>
              {productionTypes.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setForm((f) => ({ ...f, productionType: item }))}
                  style={[styles.chip, form.productionType === item && styles.chipActive]}
                >
                  <Text
                    style={form.productionType === item ? styles.chipTextActive : styles.chipText}
                  >
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Button
            label={saving ? 'Guardando…' : 'Guardar rancho'}
            onPress={submit}
            disabled={saving}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: ui.page,
  content: { ...ui.content },
  limitText: { fontSize: 16, fontWeight: '700', color: colors.text },
  limitMeta: { fontSize: 13, color: colors.muted, marginTop: spacing.s1 },
  ranchCard: { gap: spacing.s1 },
  ranchName: { fontSize: 16, fontWeight: '700', color: colors.text },
  ranchMeta: { fontSize: 13, color: colors.muted },
  fabWrap: { position: 'absolute', bottom: spacing.s4, left: spacing.s4, right: spacing.s4 },
  modalPage: ui.modalPage,
  modalContent: ui.modalContent,
  modalHeader: {
    ...ui.modalHeader,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.s3,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
  chipText: { color: colors.text, fontWeight: '600' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
});
