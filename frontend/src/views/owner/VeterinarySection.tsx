import { type ReactNode, useState } from 'react';
import { text, date, num, datetimeLocal } from '../../utils/owner-format';
import { Status, Metrics, Metric, Card, Table } from './DashboardWidgets';
import styles from './OwnerDashboard.module.css';
import { X, HeartPulse, Syringe, Eye, CheckCircle2 } from 'lucide-react';
import type { ModuleActionProps } from './module-types';
import { persistentSession } from '../../models/session.model';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { getFormError } from '../../controllers/form-error.controller';
import { RoleAction } from './RoleAction';
import { animalOptions } from '../../models/animal-options.model';

function TreatmentDetail({
  treatment,
  onClose,
}: {
  treatment: Record<string, unknown>;
  onClose: () => void;
}) {
  const facts: Array<[string, ReactNode]> = [
    ['Código', text(treatment.code)],
    ['Caravana', text(treatment.earTag)],
    ['Sexo', treatment.sex === 'MALE' ? 'Macho' : 'Hembra'],
    ['Raza', text(treatment.breed)],
    ['Nacimiento', date(treatment.birthDate)],
    ['Zona actual', text(treatment.zone, 'Sin zona')],
    ['Tratamiento', text(treatment.name)],
    ['Estado', <Status>{text(treatment.status)}</Status>],
    ['Fecha inicial', date(treatment.startDate)],
    ['Fecha prevista', date(treatment.expectedEndDate)],
    ['Fecha completada', date(treatment.actualEndDate)],
    ['Descripción', text(treatment.description)],
    ['Observaciones', text(treatment.observations)],
  ];
  return (
    <div role="presentation" className={styles.modalBackdrop} onMouseDown={onClose}>
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="treatment-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="treatment-detail-title">Tratamiento de {text(treatment.code)}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className={styles.animalDetail}>
          <dl className={styles.detailList}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}

export function Veterinaria({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [mode, setMode] = useState<'vaccine' | 'treatment'>('vaccine');
  const [completing, setCompleting] = useState<string | null>(null);
  const [viewingTreatment, setViewingTreatment] = useState<Record<string, unknown> | null>(null);
  const currentUserId = persistentSession.user()?.id;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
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
  const complete = async (kind: 'vaccinations' | 'treatments', id: unknown) => {
    const actionId = `${kind}-${text(id)}`;
    setCompleting(actionId);
    try {
      const result = await ownerDashboardApi.createRoleRecord(`${kind}/${text(id)}/complete`, {
        ranchId: num(data.context?.ranchId),
      });
      notify({ kind: 'success', message: result.message });
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setCompleting(null);
    }
  };
  return (
    <>
      <div className={styles.moduleToolbar}>
        <div className={styles.segmentedControl} aria-label="Tipo de registro">
          <button
            type="button"
            className={mode === 'vaccine' ? styles.selectedAction : ''}
            onClick={() => setMode('vaccine')}
          >
            Vacunaciones
          </button>
          <button
            type="button"
            className={mode === 'treatment' ? styles.selectedAction : ''}
            onClick={() => setMode('treatment')}
          >
            Tratamientos
          </button>
        </div>
        {canWrite &&
          (mode === 'vaccine' ? (
            <RoleAction
              inline
              title="Registrar vacunación"
              path="vaccinations"
              ranchId={num(data.context?.ranchId)}
              notify={notify}
              onChanged={onChanged}
              fields={[
                {
                  name: 'animalId',
                  label: 'Animal',
                  required: true,
                  searchable: true,
                  options: animalOptions(data),
                },
                {
                  name: 'vaccineName',
                  label: 'Vacuna',
                  required: true,
                  options: data.vaccineCatalog.map((v) => ({
                    value: text(v.name),
                    label: text(v.name),
                  })),
                },
                {
                  name: 'applicationDate',
                  label: 'Fecha de aplicación',
                  type: 'datetime-local',
                  required: true,
                },
                { name: 'dose', label: 'Dosis (mL)', type: 'number', step: '0.01', required: true },
                { name: 'nextDoseDate', label: 'Próxima dosis', type: 'date' },
                {
                  name: 'route',
                  label: 'Vía de aplicación',
                  required: true,
                  options: [
                    { value: 'Subcutánea', label: 'Subcutánea' },
                    { value: 'Intramuscular', label: 'Intramuscular' },
                    { value: 'Intravenosa', label: 'Intravenosa' },
                    { value: 'Oral', label: 'Oral' },
                    { value: 'Intranasal', label: 'Intranasal' },
                  ],
                },
              ]}
            />
          ) : (
            <RoleAction
              inline
              title="Registrar tratamiento"
              path="treatments"
              ranchId={num(data.context?.ranchId)}
              notify={notify}
              onChanged={onChanged}
              fields={[
                {
                  name: 'animalId',
                  label: 'Animal',
                  required: true,
                  searchable: true,
                  options: animalOptions(data),
                },
                {
                  name: 'treatmentNames',
                  label: 'Tipos de tratamiento (puedes elegir varios)',
                  required: true,
                  multiple: true,
                  options: treatmentTypes.map((name) => ({
                    value: name === 'Otro tratamiento veterinario' ? '__OTHER_TREATMENT__' : name,
                    label: name,
                  })),
                },
                {
                  name: 'customTreatmentName',
                  label: 'Especifica el otro tratamiento',
                  required: true,
                  showWhen: {
                    field: 'treatmentNames',
                    value: '__OTHER_TREATMENT__',
                    mode: 'includes',
                  },
                },
                { name: 'startDate', label: 'Fecha inicial', type: 'date', required: true },
                { name: 'endDate', label: 'Fecha final', type: 'date' },
                {
                  name: 'status',
                  label: 'Estado',
                  required: true,
                  options: [
                    { value: 'PLANNED', label: 'Planificado' },
                    { value: 'ACTIVE', label: 'Activo' },
                    { value: 'COMPLETED', label: 'Completado' },
                    { value: 'CANCELLED', label: 'Cancelado' },
                  ],
                },
                { name: 'description', label: 'Descripción' },
              ]}
            />
          ))}
      </div>
      <Metrics>
        <Metric label="TRATAMIENTOS" value={String(data.treatments.length)} Icon={HeartPulse} />
        <Metric label="VACUNACIONES" value={String(data.vaccinations.length)} Icon={Syringe} />
      </Metrics>
      {mode === 'treatment' ? (
        <Card className={styles.tableCard}>
          <h2>Tratamientos</h2>
          <Table
            headers={[
              'ANIMAL',
              'TRATAMIENTO',
              'INICIO',
              'FIN PREVISTO',
              'ESTADO',
              ...(canWrite ? ['ACCIÓN'] : []),
            ]}
            rows={data.treatments.map((t) => {
              const closed = ['COMPLETED', 'CANCELLED'].includes(text(t.status).toUpperCase());
              const completed = text(t.status).toUpperCase() === 'COMPLETED';
              const endDate = String(t.expectedEndDate ?? '').slice(0, 10);
              const editable = !closed && (!endDate || endDate > today);
              return [
                text(t.code),
                text(t.name),
                date(t.startDate),
                date(t.expectedEndDate),
                <Status>{text(t.status)}</Status>,
                ...(canWrite
                  ? [
                      completed ? (
                        <button
                          type="button"
                          className={styles.primary}
                          onClick={() => setViewingTreatment(t)}
                        >
                          <Eye size={17} />
                          Ver
                        </button>
                      ) : num(t.createdBy) === currentUserId && editable ? (
                        <div className={styles.rowActions}>
                          <RoleAction
                            inline
                            title="Editar tratamiento"
                            path={`records/treatments/${text(t.id)}`}
                            method="put"
                            ranchId={num(data.context?.ranchId)}
                            notify={notify}
                            onChanged={onChanged}
                            fields={[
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
                                options: [
                                  { value: 'PLANNED', label: 'Planificado' },
                                  { value: 'ACTIVE', label: 'Activo' },
                                  { value: 'COMPLETED', label: 'Completado' },
                                  { value: 'CANCELLED', label: 'Cancelado' },
                                ],
                              },
                              {
                                name: 'description',
                                label: 'Descripción',
                                value: text(t.description, ''),
                              },
                            ]}
                          />
                        </div>
                      ) : (
                        '—'
                      ),
                    ]
                  : []),
              ];
            })}
          />
        </Card>
      ) : (
        <Card className={styles.tableCard}>
          <h2>Vacunas</h2>
          <Table
            headers={[
              'ANIMAL',
              'VACUNA',
              'APLICACIÓN',
              'DOSIS',
              'PRÓXIMA DOSIS',
              'ESTADO',
              ...(canWrite ? ['ACCIÓN'] : []),
            ]}
            rows={data.vaccinations.map((v) => {
              const completed = text(v.completionStatus).toUpperCase() === 'COMPLETED';
              const nextDose = String(v.nextDoseDate ?? '').slice(0, 10);
              const overdue = !completed && Boolean(nextDose) && nextDose < today;
              const canEdit = !completed && (!nextDose || nextDose > today);
              const canComplete = !completed && Boolean(nextDose) && nextDose <= today;
              const actionId = `vaccinations-${text(v.id)}`;
              return [
                text(v.code),
                text(v.vaccine),
                date(v.applicationDate),
                `${text(v.dose)} ${text(v.doseUnit, 'mL')}`,
                date(v.nextDoseDate),
                <Status>{overdue ? 'OVERDUE' : text(v.completionStatus, 'PENDING')}</Status>,
                ...(canWrite
                  ? [
                      num(v.createdBy) === currentUserId && (canEdit || canComplete) ? (
                        <div className={styles.rowActions}>
                          {canEdit && (
                            <RoleAction
                              inline
                              title="Editar vacunación"
                              path={`records/vaccinations/${text(v.id)}`}
                              method="put"
                              ranchId={num(data.context?.ranchId)}
                              notify={notify}
                              onChanged={onChanged}
                              fields={[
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
                                  type: 'datetime-local',
                                  required: true,
                                  value: datetimeLocal(v.applicationDate),
                                },
                                {
                                  name: 'dose',
                                  label: 'Dosis (mL)',
                                  type: 'number',
                                  step: '0.01',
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
                                  options: [
                                    'Subcutánea',
                                    'Intramuscular',
                                    'Intravenosa',
                                    'Oral',
                                    'Intranasal',
                                  ].map((value) => ({ value, label: value })),
                                },
                                {
                                  name: 'observations',
                                  label: 'Observaciones',
                                  value: text(v.observations, ''),
                                },
                              ]}
                            />
                          )}
                          {canComplete && (
                            <button
                              type="button"
                              className={styles.primary}
                              disabled={completing === actionId}
                              onClick={() => void complete('vaccinations', v.id)}
                            >
                              <CheckCircle2 size={17} />
                              {completing === actionId ? 'Completando…' : 'Completar'}
                            </button>
                          )}
                        </div>
                      ) : (
                        '—'
                      ),
                    ]
                  : []),
              ];
            })}
          />
        </Card>
      )}
      {viewingTreatment && (
        <TreatmentDetail treatment={viewingTreatment} onClose={() => setViewingTreatment(null)} />
      )}
    </>
  );
}
