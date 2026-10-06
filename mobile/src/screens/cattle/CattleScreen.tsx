import { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  StyleSheet,
} from 'react-native';
import { FileSpreadsheet, X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { ownerApi, type AnimalInput } from '../../services/owner/owner.api';
import { getFormError } from '../../services/api/client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money } from '../../utils/format';
import { colors, spacing, radius } from '../../theme/tokens';
import { ui } from '../../theme/ui';
import { typography } from '../../theme/typography';
import { pickCattleExcel } from '../../utils/cattle-excel';

type FormState = {
  code: string;
  earTag: string;
  sex: 'MALE' | 'FEMALE';
  breed: string;
  birthDate: string;
  initialWeight: string;
  zoneId: string;
  estimatedValue: string;
};

const emptyForm: FormState = {
  code: '',
  earTag: '',
  sex: 'MALE',
  breed: '',
  birthDate: '',
  initialWeight: '',
  zoneId: '',
  estimatedValue: '',
};

export function CattleScreen() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [query, setQuery] = useState('');
  const [sexFilter, setSexFilter] = useState<'ALL' | 'MALE' | 'FEMALE'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canWrite = !!user && ['RANCH_OWNER', 'CO_OWNER', 'FIELD_COLLABORATOR'].includes(user.role);
  const canManage = !!user && ['RANCH_OWNER', 'CO_OWNER'].includes(user.role);
  const ranchId = data ? num(data.context?.ranchId) : 0;

  const list = useMemo(() => {
    if (!data) return [];
    return data.animals.filter((a) => {
      const matchesSex = sexFilter === 'ALL' || a.sex === sexFilter;
      const matchesQuery = Object.values(a).join(' ').toLowerCase().includes(query.toLowerCase());
      return matchesSex && matchesQuery;
    });
  }, [data, sexFilter, query]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (animal: Record<string, unknown>) => {
    setEditingId(num(animal.id));
    setForm({
      code: text(animal.code, ''),
      earTag: text(animal.earTag, ''),
      sex: (animal.sex as 'MALE' | 'FEMALE') ?? 'MALE',
      breed: text(animal.breed, ''),
      birthDate: String(animal.birthDate ?? '').slice(0, 10),
      initialWeight: '',
      zoneId: text(data?.zones.find((z) => z.name === animal.zone)?.id, ''),
      estimatedValue: text(animal.estimatedValue, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token || !data) return;
    if (!form.code || !form.earTag || !form.breed) {
      setNotice({ kind: 'error', message: 'Completa código, caravana y raza.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      if (editingId) {
        await ownerApi.updateAnimal(token, editingId, ranchId, {
          code: form.code,
          earTag: form.earTag,
          sex: form.sex,
          breed: form.breed,
          birthDate: form.birthDate || undefined,
          zoneId: form.zoneId ? Number(form.zoneId) : undefined,
          estimatedValue: form.estimatedValue ? Number(form.estimatedValue) : undefined,
        });
      } else {
        const input: AnimalInput = {
          code: form.code,
          earTag: form.earTag,
          sex: form.sex,
          breed: form.breed,
          birthDate: form.birthDate || undefined,
          initialWeight: form.initialWeight ? Number(form.initialWeight) : undefined,
          zoneId: form.zoneId ? Number(form.zoneId) : undefined,
          estimatedValue: form.estimatedValue ? Number(form.estimatedValue) : undefined,
        };
        await ownerApi.createAnimals(token, [input], ranchId);
      }
      setModalOpen(false);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  // Importación masiva desde la plantilla de Excel; sin conexión queda en cola como un solo cambio.
  const [importing, setImporting] = useState(false);
  const importExcel = async () => {
    if (!token || !data) return;
    setImporting(true);
    try {
      const animals = await pickCattleExcel(data.zones);
      if (!animals) return;
      const result = await ownerApi.createAnimals(token, animals, ranchId);
      Alert.alert(
        'Importación lista',
        (result as { offline?: boolean }).offline
          ? `${animals.length} animal(es) guardados en el teléfono. Se subirán al volver al modo en línea.`
          : `${animals.length} animal(es) registrados correctamente.`,
      );
      reload();
    } catch (caught) {
      Alert.alert(
        'No se pudo importar',
        caught instanceof Error && !('status' in caught) ? caught.message : getFormError(caught),
      );
    } finally {
      setImporting(false);
    }
  };

  const runRemoval = async (action: () => Promise<{ message: string }>) => {
    try {
      await action();
      reload();
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    }
  };

  const confirmRemove = (animal: Record<string, unknown>) => {
    if (!token) return;
    Alert.alert(
      `Gestionar animal ${text(animal.code)}`,
      '¿Seguro que deseas eliminar este registro? También puedes marcarlo como vendido: su valor estimado se registrará como ingreso en Finanzas.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Marcar como vendido',
          onPress: () => runRemoval(() => ownerApi.markAnimalSold(token, num(animal.id), ranchId)),
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => runRemoval(() => ownerApi.deleteAnimal(token, num(animal.id), ranchId)),
        },
      ],
    );
  };

  const status = loading ? 'loading' : error ? 'error' : !data ? 'empty' : 'success';

  return (
    <View style={styles.page}>
      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        <View style={styles.toolbar}>
          <TextField
            label="Buscar"
            value={query}
            onChangeText={setQuery}
            placeholder="Código, caravana o raza"
          />
          <View style={styles.chipRow}>
            {(['ALL', 'MALE', 'FEMALE'] as const).map((value) => (
              <Pressable
                key={value}
                onPress={() => setSexFilter(value)}
                style={[styles.chip, sexFilter === value && styles.chipActive]}
              >
                <Text style={sexFilter === value ? styles.chipTextActive : styles.chipText}>
                  {value === 'ALL' ? 'Todos' : value === 'MALE' ? 'Machos' : 'Hembras'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <FlatList
          data={list}
          keyExtractor={(item) => text(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No hay animales que coincidan con los filtros.</Text>
          }
          renderItem={({ item: a }) => (
            <Card style={styles.animalCard}>
              <View style={styles.animalHeader}>
                <View style={{ flex: 1, marginRight: spacing.s2 }}>
                  <Text style={styles.animalCode}>{text(a.code)}</Text>
                  <Text style={styles.animalMeta}>{text(a.earTag)}</Text>
                </View>
                <Badge>{text(a.healthStatus, 'ACTIVE')}</Badge>
              </View>
              <Text style={styles.animalMeta}>
                {a.sex === 'MALE' ? 'Macho' : 'Hembra'} · {text(a.breed)}
              </Text>
              <Text style={styles.animalMeta}>
                {text(a.weight, '0')} kg · {text(a.zone)}
              </Text>
              <Text style={styles.animalMeta}>{money(a.estimatedValue)}</Text>
              {canWrite && (
                <View style={styles.animalActions}>
                  <Button label="Editar" variant="secondary" onPress={() => openEdit(a)} />
                  {canManage && (
                    <Button
                      label="Eliminar / Vendido"
                      variant="secondary"
                      onPress={() => confirmRemove(a)}
                    />
                  )}
                </View>
              )}
            </Card>
          )}
        />

        {canWrite && (
          <View style={[styles.fabWrap, styles.fabRow]}>
            <View style={{ flex: 1 }}>
              <Button
                label={importing ? 'Importando…' : 'Importar Excel'}
                variant="secondary"
                icon={FileSpreadsheet}
                loading={importing}
                onPress={importExcel}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Registrar animal" onPress={openCreate} />
            </View>
          </View>
        )}
      </AsyncState>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>{editingId ? 'Editar animal' : 'Registrar animal'}</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Código del animal"
            value={form.code}
            onChangeText={(v) => setForm((f) => ({ ...f, code: v }))}
            maxLength={100}
          />
          <TextField
            label="Caravana"
            value={form.earTag}
            onChangeText={(v) => setForm((f) => ({ ...f, earTag: v }))}
            maxLength={100}
          />
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Sexo</Text>
            <View style={styles.chipRow}>
              {(['MALE', 'FEMALE'] as const).map((value) => (
                <Pressable
                  key={value}
                  onPress={() => setForm((f) => ({ ...f, sex: value }))}
                  style={[styles.chip, form.sex === value && styles.chipActive]}
                >
                  <Text style={form.sex === value ? styles.chipTextActive : styles.chipText}>
                    {value === 'MALE' ? 'Macho' : 'Hembra'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Raza</Text>
            <View style={styles.chipRow}>
              {(data?.breeds ?? []).map((b) => (
                <Pressable
                  key={text(b.name)}
                  onPress={() => setForm((f) => ({ ...f, breed: text(b.name) }))}
                  style={[styles.chip, form.breed === text(b.name) && styles.chipActive]}
                >
                  <Text
                    style={form.breed === text(b.name) ? styles.chipTextActive : styles.chipText}
                  >
                    {text(b.name)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextField
            label="Fecha de nacimiento (AAAA-MM-DD)"
            value={form.birthDate}
            onChangeText={(v) => setForm((f) => ({ ...f, birthDate: v }))}
            placeholder="2023-01-15"
          />
          {!editingId && (
            <TextField
              label="Peso inicial (kg)"
              value={form.initialWeight}
              onChangeText={(v) => setForm((f) => ({ ...f, initialWeight: v }))}
              keyboardType="numeric"
            />
          )}
          <View style={{ gap: spacing.s1 }}>
            <Text style={styles.label}>Zona actual</Text>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setForm((f) => ({ ...f, zoneId: '' }))}
                style={[styles.chip, form.zoneId === '' && styles.chipActive]}
              >
                <Text style={form.zoneId === '' ? styles.chipTextActive : styles.chipText}>
                  Sin asignar
                </Text>
              </Pressable>
              {(data?.zones ?? []).map((z) => (
                <Pressable
                  key={text(z.id)}
                  onPress={() => setForm((f) => ({ ...f, zoneId: text(z.id) }))}
                  style={[styles.chip, form.zoneId === text(z.id) && styles.chipActive]}
                >
                  <Text
                    style={form.zoneId === text(z.id) ? styles.chipTextActive : styles.chipText}
                  >
                    {text(z.name)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextField
            label="Valor estimado"
            value={form.estimatedValue}
            onChangeText={(v) => setForm((f) => ({ ...f, estimatedValue: v }))}
            keyboardType="numeric"
          />
          <Button
            label={saving ? 'Guardando…' : 'Guardar animal'}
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
  toolbar: { padding: spacing.s4, gap: spacing.s3 },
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
  list: { paddingHorizontal: spacing.s4, paddingBottom: 100, gap: spacing.s3 },
  emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
  animalCard: { gap: spacing.s1 },
  animalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  animalCode: { fontSize: 17, fontWeight: '700', color: colors.text },
  animalMeta: { fontSize: 13, color: colors.muted },
  animalActions: { flexDirection: 'row', gap: spacing.s2, marginTop: spacing.s2 },
  fabWrap: { position: 'absolute', bottom: spacing.s4, left: spacing.s4, right: spacing.s4 },
  fabRow: { flexDirection: 'row', gap: spacing.s2 },
  modalPage: ui.modalPage,
  modalContent: ui.modalContent,
  modalHeader: {
    ...ui.modalHeader,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
});
