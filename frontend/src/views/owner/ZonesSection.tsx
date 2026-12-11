import type { OwnerData } from '../../models/owner-dashboard.model';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import type { Notice } from './module-types';
import { useState, type FormEvent } from 'react';
import { text, num } from '../../utils/owner-format';
import styles from './OwnerDashboard.module.css';
import { MapPin, Building2, Beef, Wheat, X, LoaderCircle, Save } from 'lucide-react';
import { Metrics, Metric, Card, Empty } from './DashboardWidgets';
import { meterLevel } from '../../utils/owner-format';
import { RoleAction } from './RoleAction';

const zoneTypes = [
  ['GRAZING', 'Pastoreo'],
  ['CORRAL', 'Corral'],
  ['FEEDING', 'Alimentación'],
  ['WATER', 'Agua'],
  ['VETERINARY', 'Veterinaria'],
  ['ISOLATION', 'Aislamiento'],
  ['OTHER', 'Otra'],
] as const;

export function Zonas({
  data,
  onChanged,
  notify,
}: {
  data: OwnerData;
  onChanged: () => void;
  notify: (notice: Notice) => void;
}) {
  const [open, setOpen] = useState(false),
    [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const result = await ownerDashboardApi.createZone({
        name: text(form.get('name'), ''),
        zoneType: text(form.get('zoneType')),
        capacity: Number(form.get('capacity')) || undefined,
        description: text(form.get('description'), '') || undefined,
        ranchId: num(data.context?.ranchId),
      });
      notify({ kind: 'success', message: result.message });
      setOpen(false);
      onChanged();
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data
        ?.message;
      notify({ kind: 'error', message: message ?? 'No se pudo registrar la zona.' });
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => setOpen(true)}>
          <MapPin size={17} />
          Registrar zona o corral
        </button>
      </div>
      <Metrics>
        <Metric label="ZONAS ACTIVAS" value={String(data.zones.length)} Icon={MapPin} />
        <Metric
          label="CAPACIDAD TOTAL"
          value={String(data.zones.reduce((sum, z) => sum + num(z.capacity), 0))}
          Icon={Building2}
        />
        <Metric
          label="ANIMALES ASIGNADOS"
          value={String(data.zones.reduce((sum, z) => sum + num(z.occupancy), 0))}
          Icon={Beef}
        />
      </Metrics>
      <Card>
        <div className={styles.zoneGrid}>
          {data.zones.map((z) => {
            const capacity = num(z.capacity),
              occupancy = num(z.occupancy),
              label = zoneTypes.find((item) => item[0] === z.zoneType)?.[1] ?? 'Otra';
            return (
              <div className={styles.zone} key={text(z.id)}>
                <div className={styles.zoneHeading}>
                  <MapPin />
                  <div>
                    <strong>{text(z.name)}</strong>
                    <span>{label}</span>
                  </div>
                </div>
                <b>
                  {occupancy}/{capacity || 'Sin límite'}
                </b>
                <span className={styles.zoneFeeding}>
                  <Wheat size={15} />
                  {z.feedingPlan ? text(z.feedingPlan) : 'Sin plan de alimentación'}
                </span>
                {capacity > 0 && (
                  <div className={styles.track} data-level={meterLevel(occupancy, capacity)}>
                    <i style={{ width: `${Math.min(100, (occupancy / capacity) * 100)}%` }} />
                  </div>
                )}
                <RoleAction
                  inline
                  title="Editar zona"
                  path={`records/zones/${text(z.id)}`}
                  method="put"
                  ranchId={num(data.context?.ranchId)}
                  notify={notify}
                  onChanged={onChanged}
                  fields={[
                    { name: 'name', label: 'Nombre', required: true, value: text(z.name) },
                    {
                      name: 'zoneType',
                      label: 'Tipo',
                      required: true,
                      value: text(z.zoneType),
                      options: zoneTypes.map(([value, label]) => ({ value, label })),
                    },
                    {
                      name: 'capacity',
                      label: 'Capacidad',
                      type: 'number',
                      value: text(z.capacity, ''),
                    },
                    { name: 'description', label: 'Descripción', value: text(z.description, '') },
                  ]}
                />
              </div>
            );
          })}
        </div>
        {!data.zones.length && <Empty label="Registra la primera zona o corral del rancho." />}
      </Card>
      {open && (
        <div
          role="presentation"
          className={styles.modalBackdrop}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="zone-title"
          >
            <header>
              <h2 id="zone-title">Registrar zona o corral</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            <form onSubmit={submit}>
              <div className={styles.formGrid}>
                <label>
                  Nombre *
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={150}
                    placeholder="Ej. Potrero Norte"
                  />
                </label>
                <label>
                  Tipo *
                  <select name="zoneType" required>
                    {zoneTypes.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Capacidad de animales
                  <input name="capacity" type="number" min="1" max="100000" placeholder="Ej. 80" />
                </label>
                <label className={styles.fullField}>
                  Descripción
                  <textarea
                    name="description"
                    maxLength={1000}
                    rows={4}
                    placeholder="Características o uso de esta zona"
                  />
                </label>
              </div>
              <footer>
                <button type="button" onClick={() => setOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className={styles.primary} disabled={saving}>
                  {saving ? (
                    <>
                      <LoaderCircle className={styles.spin} />
                      Guardando…
                    </>
                  ) : (
                    <>
                      <Save size={17} />
                      Guardar zona
                    </>
                  )}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
