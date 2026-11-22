import { sanitizeIdentifier, validateEarTag } from '../../../../shared/ear-tag';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { Beef, Download, Eye, FileDown, FileUp, X } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { type AnimalInput } from '../../models/owner.model';
import { ownerApi } from '../../controllers/owner.controller';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, money } from '../../utils/format';
import { spacing, radius } from '../../theme/tokens';

import { pickCattleExcel, saveCattleWorkbook } from '../../utils/cattle-excel';
import { AnimalDetailModal } from './AnimalDetailModal';
import { validateBirthDate } from '../../utils/birth-date';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';
import { SelectField } from '../../components/ui/SelectField';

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
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [query, setQuery] = useState('');
  const [sexFilter, setSexFilter] = useState<'ALL' | 'MALE' | 'FEMALE'>('ALL');
  const [breedFilter, setBreedFilter] = useState('ALL');
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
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
      const matchesBreed = breedFilter === 'ALL' || a.breed === breedFilter;
      const matchesQuery = Object.values(a).join(' ').toLowerCase().includes(query.toLowerCase());
      return matchesSex && matchesBreed && matchesQuery;
    });
  }, [data, sexFilter, breedFilter, query]);
  const breeds = (data?.breeds ?? []).map((item) => text(item.name, '')).filter(Boolean);

  const saveWorkbook = async (
    rows: Record<string, unknown>[],
    filename: string,
    includeCode = false,
  ) => {
    try {
      await saveCattleWorkbook(rows, filename, includeCode);
    } catch (caught) {
      Alert.alert(
        'Error',
        caught instanceof Error ? caught.message : 'No se pudo generar el archivo Excel.',
      );
    }
  };
  const downloadTemplate = () =>
    saveWorkbook(
      [
        {
          Caravana: 'CAR-0013',
          Sexo: 'Macho',
          Raza: 'Angus',
          FechaNacimiento: '2023-01-15',
          PesoInicial: 350,
          Zona: text(data?.zones[0]?.name, ''),
          ValorEstimado: 0,
        },
      ],
      'plantilla-ganado',
    );
  const exportExcel = () =>
    saveWorkbook(
      list.map((a) => ({
        Código: a.code,
        Caravana: a.earTag,
        Sexo: a.sex === 'MALE' ? 'Macho' : 'Hembra',
        Raza: a.breed,
        FechaNacimiento: a.birthDate,
        PesoInicial: a.weight,
        Zona: a.zone,
        ValorEstimado: a.estimatedValue,
      })),
      'ganado-exportado',
      true,
    );
  const ageOf = (birthDate: unknown) => {
    const birth = new Date(String(birthDate ?? ''));
    if (Number.isNaN(birth.getTime())) return null;
    return Math.max(0, Math.floor((Date.now() - birth.getTime()) / (365.25 * 86_400_000)));
  };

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
    const tagError = validateEarTag(form.earTag);
    if (tagError || !form.breed) {
      setNotice({ kind: 'error', message: tagError || 'Selecciona la raza.' });
      return;
    }
    // Sin conexión el animal se guarda en el teléfono: una fecha imposible debe frenarse aquí.
    const birthDateError = validateBirthDate(form.birthDate);
    if (birthDateError) {
      setNotice({ kind: 'error', message: `${birthDateError} Usa el formato AAAA-MM-DD.` });
      return;
    }
    const initialWeight = form.initialWeight ? Number(form.initialWeight) : undefined;
    if (
      initialWeight !== undefined &&
      (!Number.isFinite(initialWeight) || initialWeight < 10 || initialWeight > 2000)
    ) {
      setNotice({
        kind: 'error',
        message: 'El peso inicial debe estar entre 10 y 2.000 kg.',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      if (editingId) {
        await ownerApi.updateAnimal(token, editingId, ranchId, {
          earTag: form.earTag,
          sex: form.sex,
          breed: form.breed,
          birthDate: form.birthDate || undefined,
          estimatedValue: form.estimatedValue ? Number(form.estimatedValue) : undefined,
        });
      } else {
        const input: AnimalInput = {
          earTag: form.earTag,
          sex: form.sex,
          breed: form.breed,
          birthDate: form.birthDate || undefined,
          initialWeight,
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
          <View style={styles.actions}>
            {canWrite && (
              <Button
                size="sm"
                variant="secondary"
                icon={FileDown}
                label="Descargar plantilla"
                onPress={() => void downloadTemplate()}
                style={styles.action}
              />
            )}
            {canWrite && (
              <Button
                size="sm"
                variant="secondary"
                icon={FileUp}
                label={importing ? 'Importando…' : 'Importar Excel'}
                loading={importing}
                onPress={importExcel}
                style={styles.action}
              />
            )}
            <Button
              size="sm"
              variant="secondary"
              icon={Download}
              label="Exportar Excel"
              onPress={() => void exportExcel()}
              style={styles.action}
            />
            {canWrite && (
              <Button
                size="sm"
                icon={Beef}
                label="Registrar animal"
                onPress={openCreate}
                style={styles.action}
              />
            )}
          </View>
          <TextField
            label="Buscar"
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por código, caravana o raza"
          />
          <View style={styles.chipRow}>
            {(['ALL', 'MALE', 'FEMALE'] as const).map((value) => (
              <Pressable
                key={value}
                onPress={() => setSexFilter(value)}
                style={[styles.chip, sexFilter === value && styles.chipActive]}
              >
                <Text style={sexFilter === value ? styles.chipTextActive : styles.chipText}>
                  {value === 'ALL' ? 'Todos los sexos' : value === 'MALE' ? 'Machos' : 'Hembras'}
                </Text>
              </Pressable>
            ))}
          </View>
          <SelectField
            label="Raza"
            value={breedFilter}
            options={[
              { value: 'ALL', label: 'Todas las razas' },
              ...breeds.map((item) => ({ value: item, label: item })),
            ]}
            onChange={setBreedFilter}
          />
        </View>

        <FlatList
          data={list}
          keyExtractor={(item) => text(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No hay animales que coincidan con los filtros.</Text>
          }
          renderItem={({ item: a }) => {
            const age = ageOf(a.birthDate);
            return (
              <Card style={styles.animalCard}>
                <View style={styles.animalHeader}>
                  <Pressable
                    style={styles.animalDetailLink}
                    onPress={() => setDetail(a)}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver detalle del animal ${text(a.code)}`}
                    accessibilityHint="Abre la ficha completa y su plan de alimentación"
                  >
                    <Text style={[styles.animalCode, styles.link]}>{text(a.code)}</Text>
                    <Text style={styles.animalMeta} numberOfLines={2}>
                      Caravana {text(a.earTag)} · Toca para ver la ficha
                    </Text>
                  </Pressable>
                  <Badge>{text(a.healthStatus, 'ACTIVE')}</Badge>
                </View>
                <Text style={styles.animalMeta}>
                  {a.sex === 'MALE' ? 'Macho' : 'Hembra'} · {text(a.breed)} ·{' '}
                  {age === null ? '—' : `${age} años`}
                </Text>
                <Text style={styles.animalMeta}>
                  {text(a.weight, '0')} kg · {text(a.zone)}
                </Text>
                <Text style={styles.animalMeta}>
                  Alimentación: {text(a.feedingPlan, 'Sin plan')} · {money(a.estimatedValue)}
                </Text>
                <View style={styles.animalActions}>
                  <Button
                    size="sm"
                    label="Ver detalle"
                    variant="secondary"
                    icon={Eye}
                    onPress={() => setDetail(a)}
                    style={styles.cardAction}
                  />
                  {canWrite && (
                    <Button
                      size="sm"
                      label="Editar"
                      variant="secondary"
                      onPress={() => openEdit(a)}
                      style={styles.cardAction}
                    />
                  )}
                  {canWrite && canManage && (
                    <Button
                      size="sm"
                      label="Eliminar / Vendido"
                      variant="secondary"
                      onPress={() => confirmRemove(a)}
                      style={styles.cardAction}
                    />
                  )}
                </View>
              </Card>
            );
          }}
        />
      </AsyncState>
      {data && <AnimalDetailModal data={data} animal={detail} onClose={() => setDetail(null)} />}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>{editingId ? 'Editar animal' : 'Registrar animal'}</Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          {editingId && <TextField label="Código del animal" value={form.code} editable={false} />}
          <TextField
            label="Caravana"
            value={form.earTag}
            onChangeText={(v) => setForm((f) => ({ ...f, earTag: sanitizeIdentifier(v) }))}
            maxLength={20}
            error={form.earTag ? validateEarTag(form.earTag) : undefined}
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
          <SelectField
            label="Raza"
            value={form.breed}
            options={(data?.breeds ?? []).map((b) => ({
              value: text(b.name),
              label: text(b.name),
            }))}
            onChange={(breed) => setForm((f) => ({ ...f, breed }))}
          />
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
          <SelectField
            label={editingId ? 'Zona actual (solo lectura)' : 'Zona actual'}
            disabled={!!editingId}
            value={form.zoneId}
            options={[
              { value: '', label: 'Sin asignar' },
              ...(data?.zones ?? []).map((z) => ({ value: text(z.id), label: text(z.name) })),
            ]}
            onChange={(zoneId) => setForm((f) => ({ ...f, zoneId }))}
          />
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

const makeStyles = ({ colors, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    toolbar: { padding: spacing.s4, gap: spacing.s3 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    action: { flexGrow: 1, flexBasis: '46%' },
    link: { color: colors.green700, textDecorationLine: 'underline' },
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
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
    list: {
      paddingHorizontal: spacing.s4,
      paddingBottom: spacing.s5 + bottomInset,
      gap: spacing.s3,
    },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
    animalCard: { gap: spacing.s1 },
    animalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    animalCode: { fontSize: 17, fontWeight: '700', color: colors.text },
    animalDetailLink: {
      flex: 1,
      minHeight: 44,
      marginRight: spacing.s2,
      justifyContent: 'center',
    },
    animalMeta: { fontSize: 13, color: colors.muted },
    animalActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.s2,
      marginTop: spacing.s2,
    },
    cardAction: { flexGrow: 1, flexBasis: '46%' },
    fabWrap: {
      position: 'absolute',
      bottom: spacing.s4 + bottomInset,
      left: spacing.s4,
      right: spacing.s4,
    },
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
