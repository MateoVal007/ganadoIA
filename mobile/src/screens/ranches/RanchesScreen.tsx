import { useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { X, Warehouse, Pencil } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { type RanchInput } from '../../models/ranches.model';
import { ranchesApi } from '../../controllers/ranches.controller';
import { ApiError, getFormError } from '../../models/api-error.model';
import { ranchLocations } from '../../utils/ranch-locations';
import {
  sanitizeBusinessName,
  validateBusinessName,
  validateRanchSurface,
} from '../../utils/ranch-validation';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num } from '../../utils/format';
import { spacing, radius } from '../../theme/tokens';

import { accountCountry } from '../../utils/account';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { SelectField } from '../../components/ui/SelectField';

const locations: Record<string, Record<string, string[]>> = ranchLocations;
const productionTypes = [
  'Cría',
  'Leche',
  'Engorde',
  'Doble propósito',
  'Mixto',
  'Otro',
  'Cría y engorde',
  'Cría pura',
];

type FormState = {
  name: string;
  department: string;
  city: string;
  surface: string;
  productionType: string;
};
const emptyForm: FormState = {
  name: '',
  department: '',
  city: '',
  surface: '',
  productionType: 'Engorde',
};

export function RanchesScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const surfaceDraftError = useRef('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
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

  const subdivisions = locations[country] ?? {};
  const departments = Object.keys(subdivisions);
  const original = data?.ranches.find((ranch) => num(ranch.ranchId) === editingId);
  const originalDepartment = text(original?.department, '');
  const originalCity = text(original?.city, '');
  if (originalDepartment && originalCity && !departments.includes(originalDepartment))
    departments.push(originalDepartment);
  const cities = [
    ...(Object.hasOwn(subdivisions, form.department) ? (subdivisions[form.department] ?? []) : []),
  ];
  if (form.department === originalDepartment && originalCity && !cities.includes(originalCity))
    cities.push(originalCity);

  function changeField(field: keyof FormState, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'department' ? { city: '' } : {}),
    }));
    setFieldErrors((current) => ({
      ...current,
      [field]: '',
      ...(field === 'department' ? { city: '' } : {}),
    }));
  }

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    surfaceDraftError.current = '';
    setFieldErrors({});
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (ranch: Record<string, unknown>) => {
    setEditingId(num(ranch.ranchId));
    setForm({
      name: text(ranch.ranchName, ''),
      department: text(ranch.department, ''),
      city: text(ranch.city, ''),
      surface: text(ranch.surface, ''),
      productionType: text(ranch.productionType, ''),
    });
    surfaceDraftError.current = '';
    setFieldErrors({});
    setNotice(null);
    setModalOpen(true);
  };

  const close = () => {
    if (!saving) setModalOpen(false);
  };

  const submit = async () => {
    if (!token || !canManage || saving || (!editingId && atLimit)) return;
    const name = form.name.trim().replace(/\s+/g, ' ');
    const surface = form.surface.trim();
    const errors = {
      name: validateBusinessName(name, 'El nombre del rancho'),
      department: departments.includes(form.department)
        ? ''
        : 'Selecciona un departamento, estado o provincia válido.',
      city: cities.includes(form.city)
        ? ''
        : 'Selecciona una ciudad o municipio del departamento, estado o provincia.',
      surface: surfaceDraftError.current || validateRanchSurface(surface),
      productionType: productionTypes.includes(form.productionType)
        ? ''
        : 'Selecciona un tipo de producción válido.',
    };
    setFieldErrors(errors);
    setNotice(null);
    if (Object.values(errors).some(Boolean)) return;

    setSaving(true);
    const input: RanchInput = {
      name,
      country,
      department: form.department,
      city: form.city,
      surface: surface ? Number(surface) : undefined,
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
      if (caught instanceof ApiError && caught.code === 'RANCH_NAME_TAKEN') {
        setFieldErrors({ name: caught.message });
      } else {
        const issues: Record<string, string> = {};
        if (caught instanceof ApiError) {
          for (const issue of caught.issues ?? []) {
            if (Object.hasOwn(form, issue.path) || issue.path === 'country')
              issues[issue.path] ??= issue.message;
          }
        }
        if (Object.keys(issues).length) setFieldErrors(issues);
        else setNotice({ kind: 'error', message: getFormError(caught) });
      }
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
                <View style={styles.iconBox}>
                  <Warehouse size={20} color={colors.green800} />
                </View>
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
                    variant="soft"
                    icon={Pencil}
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

      <Modal visible={modalOpen} animationType="slide" onRequestClose={close}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>{editingId ? 'Editar rancho' : 'Registrar rancho'}</Text>
            <Pressable onPress={close} disabled={saving} accessibilityLabel="Cerrar" hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {notice && <Notice kind={notice.kind} message={notice.message} />}
          <TextField
            label="Nombre del rancho *"
            value={form.name}
            error={fieldErrors.name}
            editable={!saving}
            onChangeText={(value) => changeField('name', sanitizeBusinessName(value))}
            onBlur={() => {
              setForm((current) => ({ ...current, name: current.name.trim() }));
              setFieldErrors((current) => ({
                ...current,
                name: validateBusinessName(form.name, 'El nombre del rancho'),
              }));
            }}
            maxLength={100}
          />
          <TextField
            label="País de la cuenta *"
            value={country}
            error={fieldErrors.country}
            editable={false}
          />
          <SelectField
            label="Departamento, estado o provincia *"
            value={form.department}
            error={fieldErrors.department}
            options={departments.map((item) => ({ value: item, label: item }))}
            disabled={saving}
            onChange={(department) => changeField('department', department)}
          />
          <SelectField
            label="Ciudad o municipio *"
            value={form.city}
            error={fieldErrors.city}
            options={cities.map((item) => ({ value: item, label: item }))}
            disabled={saving || !cities.length}
            onChange={(city) => changeField('city', city)}
          />
          <TextField
            label="Superficie (hectáreas, opcional)"
            value={form.surface}
            error={fieldErrors.surface}
            editable={!saving}
            onChangeText={(value) => {
              const candidate = value.replace(/,/g, '.');
              const error = validateRanchSurface(candidate, true);
              surfaceDraftError.current = error;
              if (error) setFieldErrors((current) => ({ ...current, surface: error }));
              else changeField('surface', candidate);
            }}
            onBlur={() =>
              setFieldErrors((current) => ({
                ...current,
                surface: surfaceDraftError.current || validateRanchSurface(form.surface.trim()),
              }))
            }
            onKeyPress={({ nativeEvent }) => {
              if (!form.surface && surfaceDraftError.current && nativeEvent.key === 'Backspace') {
                surfaceDraftError.current = '';
                changeField('surface', '');
              }
            }}
            keyboardType="decimal-pad"
          />
          <SelectField
            label="Tipo de producción *"
            value={form.productionType}
            error={fieldErrors.productionType}
            options={productionTypes.map((item) => ({ value: item, label: item }))}
            disabled={saving}
            onChange={(productionType) => changeField('productionType', productionType)}
          />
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

const makeStyles = ({ colors, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    limitText: { fontSize: 16, fontWeight: '700', color: colors.text },
    limitMeta: { fontSize: 13, color: colors.muted, marginTop: spacing.s1 },
    ranchCard: { gap: spacing.s1 },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.green100,
    },
    ranchName: { fontSize: 16, fontWeight: '700', color: colors.text },
    ranchMeta: { fontSize: 13, color: colors.muted },
    fabWrap: {
      position: 'absolute',
      bottom: spacing.s4 + bottomInset,
      left: spacing.s4,
      right: spacing.s4,
    },
    modalPage: ui.modalPage,
    modalContent: ui.modalContent,
    modalHeader: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
  });
