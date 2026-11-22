import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { CheckCircle2, Eye, Pencil, X } from 'lucide-react-native';
import {
  RecordEditModal,
  datetimeLocal,
  type EditField,
} from '../../components/forms/RecordEditModal';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { veterinaryApi } from '../../controllers/veterinary.controller';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Badge } from '../../components/ui/Badge';
import { Notice } from '../../components/ui/Notice';
import { AsyncState } from '../../components/ui/AsyncState';
import { text, num, formatDate } from '../../utils/format';
import { spacing, radius } from '../../theme/tokens';

import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { SelectField } from '../../components/ui/SelectField';

const routes = ['Subcutánea', 'Intramuscular', 'Intravenosa', 'Oral', 'Intranasal'];
const treatmentTypes = [
  'Antibiótico',
  'Antiinflamatorio y analgésico',
  'Antiparasitario interno',
  'Antiparasitario externo',
  'Curación de heridas',
  'Fluidoterapia',
  'Suplementación vitamínica y mineral',
  'Tratamiento hormonal o reproductivo',
  'Tratamiento de mastitis',
  'Tratamiento respiratorio',
  'Tratamiento podal',
  'Tratamiento posoperatorio',
  'Tratamiento de soporte',
  'Otro tratamiento veterinario',
];
const statuses: Array<{ value: 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'; label: string }> =
  [
    { value: 'PLANNED', label: 'Planificado' },
    { value: 'ACTIVE', label: 'Activo' },
    { value: 'COMPLETED', label: 'Completado' },
    { value: 'CANCELLED', label: 'Cancelado' },
  ];

type Mode = 'vaccine' | 'treatment';

type VaccineForm = {
  animalId: string;
  vaccineName: string;
  applicationDate: string;
  dose: string;
  nextDoseDate: string;
  route: string;
};
const emptyVaccineForm: VaccineForm = {
  animalId: '',
  vaccineName: '',
  applicationDate: '',
  dose: '',
  nextDoseDate: '',
  route: 'Subcutánea',
};

type TreatmentForm = {
  animalId: string;
  treatmentNames: string[];
  customTreatment: string;
  startDate: string;
  endDate: string;
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  description: string;
};
const emptyTreatmentForm: TreatmentForm = {
  animalId: '',
  treatmentNames: [],
  customTreatment: '',
  startDate: '',
  endDate: '',
  status: 'PLANNED',
  description: '',
};
const localDateTime = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');
};
const localDate = () => localDateTime().slice(0, 10);

function AnimalPicker({
  animals,
  value,
  onSelect,
}: {
  animals: Array<Record<string, unknown>>;
  value: string;
  onSelect: (id: string) => void;
}) {
  return (
    <SelectField
      label="Animal"
      value={value}
      placeholder="Buscar código o caravana"
      searchable
      options={animals.map((a) => ({
        value: text(a.id),
        label: `${text(a.code)} · ${text(a.earTag)}${a.breed ? ` · ${text(a.breed)}` : ''}`,
      }))}
      onChange={onSelect}
    />
  );
}

export function VeterinaryScreen() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [mode, setMode] = useState<Mode>('vaccine');
  const [modalOpen, setModalOpen] = useState(false);
  const [vaccineForm, setVaccineForm] = useState<VaccineForm>(emptyVaccineForm);
  const [treatmentForm, setTreatmentForm] = useState<TreatmentForm>(emptyTreatmentForm);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [editing, setEditing] = useState<{
    title: string;
    path: string;
    fields: EditField[];
  } | null>(null);
  const [viewingTreatment, setViewingTreatment] = useState<Record<string, unknown> | null>(null);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;

  const canWrite = user?.role === 'VETERINARIAN';
  const ranchId = data ? num(data.context?.ranchId) : 0;

  const complete = async (kind: 'vaccination' | 'treatment', id: number) => {
    if (!token) return;
    const actionId = `${kind}-${id}`;
    setCompleting(actionId);
    setNotice(null);
    try {
      const result =
        kind === 'vaccination'
          ? await veterinaryApi.completeVaccination(token, id, ranchId)
          : await veterinaryApi.completeTreatment(token, id, ranchId);
      setNotice({ kind: 'success', message: result.message });
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setCompleting(null);
    }
  };

  const openCreate = () => {
    setVaccineForm({ ...emptyVaccineForm, applicationDate: localDateTime() });
    setTreatmentForm({ ...emptyTreatmentForm, startDate: localDate() });
    setNotice(null);
    setModalOpen(true);
  };

  const toggleTreatmentType = (value: string) => {
    setTreatmentForm((f) => ({
      ...f,
      treatmentNames: f.treatmentNames.includes(value)
        ? f.treatmentNames.filter((v) => v !== value)
        : [...f.treatmentNames, value],
    }));
  };

  const submitVaccine = async () => {
    if (!token) return;
    if (
      !vaccineForm.animalId ||
      !vaccineForm.vaccineName ||
      !vaccineForm.applicationDate ||
      !vaccineForm.dose
    ) {
      setNotice({ kind: 'error', message: 'Completa animal, vacuna, fecha y dosis.' });
      return;
    }
    const parsedDate = new Date(vaccineForm.applicationDate.replace(' ', 'T'));
    if (Number.isNaN(parsedDate.getTime())) {
      setNotice({ kind: 'error', message: 'Fecha de aplicación inválida. Usa AAAA-MM-DD HH:mm.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await veterinaryApi.createVaccination(token, {
        ranchId,
        animalId: Number(vaccineForm.animalId),
        vaccineName: vaccineForm.vaccineName,
        applicationDate: parsedDate.toISOString(),
        dose: Number(vaccineForm.dose),
        nextDoseDate: vaccineForm.nextDoseDate || undefined,
        route: vaccineForm.route,
      });
      setModalOpen(false);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const submitTreatment = async () => {
    if (!token) return;
    if (
      !treatmentForm.animalId ||
      !treatmentForm.treatmentNames.length ||
      !treatmentForm.startDate
    ) {
      setNotice({
        kind: 'error',
        message: 'Completa animal, tipo de tratamiento y fecha inicial.',
      });
      return;
    }
    const names = treatmentForm.treatmentNames.map((name) =>
      name === 'Otro tratamiento veterinario' ? treatmentForm.customTreatment.trim() : name,
    );
    if (names.some((name) => !name)) {
      setNotice({ kind: 'error', message: 'Especifica el nombre del otro tratamiento.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await veterinaryApi.createTreatment(token, {
        ranchId,
        animalId: Number(treatmentForm.animalId),
        treatmentNames: names,
        description: treatmentForm.description || undefined,
        startDate: treatmentForm.startDate,
        endDate: treatmentForm.endDate || undefined,
        status: treatmentForm.status,
      });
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
      <View style={styles.segmented}>
        <Pressable
          style={[styles.segment, mode === 'vaccine' && styles.segmentActive]}
          onPress={() => setMode('vaccine')}
        >
          <Text style={mode === 'vaccine' ? styles.segmentTextActive : styles.segmentText}>
            Vacunaciones
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segment, mode === 'treatment' && styles.segmentActive]}
          onPress={() => setMode('treatment')}
        >
          <Text style={mode === 'treatment' ? styles.segmentTextActive : styles.segmentText}>
            Tratamientos
          </Text>
        </Pressable>
      </View>
      {notice && (
        <View style={styles.noticeWrap}>
          <Notice kind={notice.kind} message={notice.message} />
        </View>
      )}

      <AsyncState status={status} errorMessage={error ?? undefined} onRetry={reload}>
        {data && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.metrics}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>TRATAMIENTOS</Text>
                <Text style={styles.metricValue}>{data.treatments.length}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>VACUNACIONES</Text>
                <Text style={styles.metricValue}>{data.vaccinations.length}</Text>
              </Card>
            </View>

            {mode === 'vaccine' ? (
              data.vaccinations.length ? (
                data.vaccinations.map((v) => {
                  const completed = text(v.completionStatus).toUpperCase() === 'COMPLETED';
                  const nextDose = String(v.nextDoseDate ?? '').slice(0, 10);
                  const overdue = !completed && Boolean(nextDose) && nextDose < today;
                  const own = num(v.createdBy) === user?.id;
                  // Mismas reglas que la web: se edita antes de la próxima dosis y se completa al llegar.
                  const canEdit = !completed && (!nextDose || nextDose > today);
                  const canComplete = !completed && Boolean(nextDose) && nextDose <= today;
                  return (
                    <Card key={text(v.id)} style={styles.recordCard}>
                      <View style={styles.recordHeader}>
                        <Text style={styles.recordTitle}>
                          {text(v.code)} · {text(v.vaccine)}
                        </Text>
                        <Badge>
                          {completed ? 'Completado' : overdue ? 'Vencida' : 'Pendiente'}
                        </Badge>
                      </View>
                      <Text style={styles.recordMeta}>
                        Aplicación: {formatDate(v.applicationDate)} · {text(v.dose)}{' '}
                        {text(v.doseUnit, 'mL')}
                      </Text>
                      <Text style={styles.recordMeta}>
                        Próxima dosis: {formatDate(v.nextDoseDate)}
                      </Text>
                      {canWrite && own && (canEdit || canComplete) && (
                        <View style={styles.actions}>
                          {canEdit && (
                            <Button
                              label="Editar vacunación"
                              size="sm"
                              variant="secondary"
                              icon={Pencil}
                              onPress={() =>
                                setEditing({
                                  title: 'Editar vacunación',
                                  path: `records/vaccinations/${text(v.id)}`,
                                  fields: [
                                    {
                                      name: 'vaccineName',
                                      label: 'Vacuna',
                                      required: true,
                                      value: text(v.vaccine),
                                      options: data.vaccineCatalog.map((item) => ({
                                        value: text(item.name),
                                        label: text(item.name),
                                      })),
                                    },
                                    {
                                      name: 'applicationDate',
                                      label: 'Fecha de aplicación',
                                      type: 'datetime',
                                      required: true,
                                      value: datetimeLocal(v.applicationDate),
                                    },
                                    {
                                      name: 'dose',
                                      label: 'Dosis (mL)',
                                      type: 'number',
                                      required: true,
                                      value: text(v.dose),
                                    },
                                    {
                                      name: 'nextDoseDate',
                                      label: 'Próxima dosis',
                                      type: 'date',
                                      value: String(v.nextDoseDate ?? '').slice(0, 10),
                                    },
                                    {
                                      name: 'route',
                                      label: 'Vía',
                                      value: text(v.route, ''),
                                      options: routes.map((value) => ({ value, label: value })),
                                    },
                                    {
                                      name: 'observations',
                                      label: 'Observaciones',
                                      value: text(v.observations, ''),
                                    },
                                  ],
                                })
                              }
                            />
                          )}
                          {canComplete && (
                            <Button
                              label={
                                completing === `vaccination-${num(v.id)}`
                                  ? 'Completando…'
                                  : 'Completar'
                              }
                              size="sm"
                              icon={CheckCircle2}
                              loading={completing === `vaccination-${num(v.id)}`}
                              onPress={() => void complete('vaccination', num(v.id))}
                            />
                          )}
                        </View>
                      )}
                    </Card>
                  );
                })
              ) : (
                <Text style={styles.emptyText}>No hay vacunaciones registradas.</Text>
              )
            ) : data.treatments.length ? (
              data.treatments.map((t) => {
                const closed = ['COMPLETED', 'CANCELLED'].includes(text(t.status).toUpperCase());
                const completed = text(t.status).toUpperCase() === 'COMPLETED';
                const endDate = String(t.expectedEndDate ?? '').slice(0, 10);
                const editable = !closed && (!endDate || endDate > today);
                const own = num(t.createdBy) === user?.id;
                return (
                  <Card key={text(t.id)} style={styles.recordCard}>
                    <View style={styles.recordHeader}>
                      <Text style={styles.recordTitle}>
                        {text(t.code)} · {text(t.name)}
                      </Text>
                      <Badge>{text(t.status)}</Badge>
                    </View>
                    <Text style={styles.recordMeta}>
                      {formatDate(t.startDate)} — {formatDate(t.expectedEndDate)}
                    </Text>
                    {canWrite && completed && (
                      <Button
                        label="Ver"
                        size="sm"
                        icon={Eye}
                        onPress={() => setViewingTreatment(t)}
                      />
                    )}
                    {canWrite && !completed && own && editable && (
                      <Button
                        label="Editar tratamiento"
                        size="sm"
                        variant="secondary"
                        icon={Pencil}
                        onPress={() =>
                          setEditing({
                            title: 'Editar tratamiento',
                            path: `records/treatments/${text(t.id)}`,
                            fields: [
                              {
                                name: 'name',
                                label: 'Tratamiento',
                                required: true,
                                value: text(t.name),
                              },
                              {
                                name: 'startDate',
                                label: 'Fecha inicial',
                                type: 'date',
                                required: true,
                                value: String(t.startDate ?? '').slice(0, 10),
                              },
                              {
                                name: 'endDate',
                                label: 'Fecha final',
                                type: 'date',
                                value: String(t.expectedEndDate ?? '').slice(0, 10),
                              },
                              {
                                name: 'status',
                                label: 'Estado',
                                required: true,
                                value: text(t.status),
                                options: statuses,
                              },
                              {
                                name: 'description',
                                label: 'Descripción',
                                type: 'multiline',
                                value: text(t.description, ''),
                              },
                            ],
                          })
                        }
                      />
                    )}
                  </Card>
                );
              })
            ) : (
              <Text style={styles.emptyText}>No hay tratamientos registrados.</Text>
            )}
          </ScrollView>
        )}

        {canWrite && (
          <View style={styles.fabWrap}>
            <Button
              label={mode === 'vaccine' ? 'Registrar vacunación' : 'Registrar tratamiento'}
              onPress={openCreate}
            />
          </View>
        )}
      </AsyncState>

      <RecordEditModal
        visible={Boolean(editing)}
        title={editing?.title ?? ''}
        path={editing?.path ?? ''}
        ranchId={ranchId}
        fields={editing?.fields ?? []}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />

      <Modal
        visible={Boolean(viewingTreatment)}
        animationType="slide"
        onRequestClose={() => setViewingTreatment(null)}
      >
        {viewingTreatment && (
          <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={[typography.h1, { flex: 1 }]}>
                Tratamiento de {text(viewingTreatment.code)}
              </Text>
              <Pressable
                onPress={() => setViewingTreatment(null)}
                hitSlop={8}
                accessibilityLabel="Cerrar"
              >
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            {(
              [
                ['Código', text(viewingTreatment.code)],
                ['Caravana', text(viewingTreatment.earTag)],
                ['Sexo', viewingTreatment.sex === 'MALE' ? 'Macho' : 'Hembra'],
                ['Raza', text(viewingTreatment.breed)],
                ['Nacimiento', formatDate(viewingTreatment.birthDate)],
                ['Zona actual', text(viewingTreatment.zone, 'Sin zona')],
                ['Tratamiento', text(viewingTreatment.name)],
                ['Estado', null],
                ['Fecha inicial', formatDate(viewingTreatment.startDate)],
                ['Fecha prevista', formatDate(viewingTreatment.expectedEndDate)],
                ['Fecha completada', formatDate(viewingTreatment.actualEndDate)],
                ['Descripción', text(viewingTreatment.description)],
                ['Observaciones', text(viewingTreatment.observations)],
              ] as Array<[string, string | null]>
            ).map(([label, value]) => (
              <View key={label} style={styles.detailRow}>
                <Text style={styles.recordMeta}>{label}</Text>
                {value === null ? (
                  <Badge>{text(viewingTreatment.status)}</Badge>
                ) : (
                  <Text style={styles.detailValue}>{value}</Text>
                )}
              </View>
            ))}
          </ScrollView>
        )}
      </Modal>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={typography.h1}>
              {mode === 'vaccine' ? 'Registrar vacunación' : 'Registrar tratamiento'}
            </Text>
            <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          {mode === 'vaccine' ? (
            <>
              <AnimalPicker
                animals={data?.animals ?? []}
                value={vaccineForm.animalId}
                onSelect={(id) => setVaccineForm((f) => ({ ...f, animalId: id }))}
              />
              <SelectField
                label="Vacuna"
                value={vaccineForm.vaccineName}
                options={(data?.vaccineCatalog ?? []).map((vac) => ({
                  value: text(vac.name),
                  label: text(vac.name),
                }))}
                onChange={(vaccineName) => setVaccineForm((f) => ({ ...f, vaccineName }))}
              />
              <TextField
                label="Fecha y hora de aplicación (AAAA-MM-DD HH:mm)"
                value={vaccineForm.applicationDate}
                onChangeText={(v) => setVaccineForm((f) => ({ ...f, applicationDate: v }))}
                placeholder="2026-09-20 14:30"
              />
              <TextField
                label="Dosis (mL)"
                value={vaccineForm.dose}
                onChangeText={(v) => setVaccineForm((f) => ({ ...f, dose: v }))}
                keyboardType="numeric"
              />
              <TextField
                label="Próxima dosis (AAAA-MM-DD, opcional)"
                value={vaccineForm.nextDoseDate}
                onChangeText={(v) => setVaccineForm((f) => ({ ...f, nextDoseDate: v }))}
                placeholder="2026-12-01"
              />
              <View style={{ gap: spacing.s1 }}>
                <Text style={styles.label}>Vía de aplicación</Text>
                <View style={styles.chipRow}>
                  {routes.map((route) => (
                    <Pressable
                      key={route}
                      onPress={() => setVaccineForm((f) => ({ ...f, route }))}
                      style={[styles.chip, vaccineForm.route === route && styles.chipActive]}
                    >
                      <Text
                        style={
                          vaccineForm.route === route ? styles.chipTextActive : styles.chipText
                        }
                      >
                        {route}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Button
                label={saving ? 'Guardando…' : 'Guardar vacunación'}
                onPress={submitVaccine}
                disabled={saving}
              />
            </>
          ) : (
            <>
              <AnimalPicker
                animals={data?.animals ?? []}
                value={treatmentForm.animalId}
                onSelect={(id) => setTreatmentForm((f) => ({ ...f, animalId: id }))}
              />
              <View style={{ gap: spacing.s1 }}>
                <Text style={styles.label}>Tipos de tratamiento (puedes elegir varios)</Text>
                <View style={styles.chipRow}>
                  {treatmentTypes.map((typeName) => (
                    <Pressable
                      key={typeName}
                      onPress={() => toggleTreatmentType(typeName)}
                      style={[
                        styles.chip,
                        treatmentForm.treatmentNames.includes(typeName) && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={
                          treatmentForm.treatmentNames.includes(typeName)
                            ? styles.chipTextActive
                            : styles.chipText
                        }
                      >
                        {typeName}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              {treatmentForm.treatmentNames.includes('Otro tratamiento veterinario') && (
                <TextField
                  label="Especifica el otro tratamiento"
                  value={treatmentForm.customTreatment}
                  onChangeText={(v) => setTreatmentForm((f) => ({ ...f, customTreatment: v }))}
                />
              )}
              <TextField
                label="Fecha inicial (AAAA-MM-DD)"
                value={treatmentForm.startDate}
                maxDate={treatmentForm.endDate || undefined}
                onChangeText={(v) => setTreatmentForm((f) => ({ ...f, startDate: v }))}
                placeholder="2026-09-20"
              />
              <TextField
                label="Fecha final (AAAA-MM-DD, opcional)"
                value={treatmentForm.endDate}
                minDate={treatmentForm.startDate || undefined}
                onChangeText={(v) => setTreatmentForm((f) => ({ ...f, endDate: v }))}
                placeholder="2026-09-30"
              />
              <View style={{ gap: spacing.s1 }}>
                <Text style={styles.label}>Estado</Text>
                <View style={styles.chipRow}>
                  {statuses.map((item) => (
                    <Pressable
                      key={item.value}
                      onPress={() => setTreatmentForm((f) => ({ ...f, status: item.value }))}
                      style={[
                        styles.chip,
                        treatmentForm.status === item.value && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={
                          treatmentForm.status === item.value
                            ? styles.chipTextActive
                            : styles.chipText
                        }
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <TextField
                label="Descripción"
                value={treatmentForm.description}
                onChangeText={(v) => setTreatmentForm((f) => ({ ...f, description: v }))}
                multiline
              />
              <Button
                label={saving ? 'Guardando…' : 'Guardar tratamiento'}
                onPress={submitTreatment}
                disabled={saving}
              />
            </>
          )}
        </ScrollView>
      </Modal>
    </View>
  );
}

const makeStyles = ({ colors, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    segmented: {
      flexDirection: 'row',
      margin: spacing.s4,
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.sm,
      padding: 4,
    },
    segment: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
    },
    segmentActive: { backgroundColor: colors.green600 },
    segmentText: { color: colors.text, fontWeight: '600' },
    segmentTextActive: { color: colors.onPrimary, fontWeight: '700' },
    content: { ...ui.content },
    noticeWrap: { paddingHorizontal: spacing.s4 },
    metrics: { ...ui.metrics, flexDirection: 'row', gap: spacing.s3 },
    metricCard: { ...ui.metricCard, flex: 1 },
    metricLabel: ui.metricLabel,
    metricValue: ui.metricValue,
    recordCard: { gap: spacing.s1 },
    recordHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.s2,
    },
    recordTitle: { fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 },
    recordMeta: { fontSize: 13, color: colors.muted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    detailRow: {
      gap: 2,
      paddingVertical: spacing.s2,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    detailValue: { fontSize: 15, fontWeight: '600', color: colors.text },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: spacing.s5, fontSize: 14 },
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
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
  });
