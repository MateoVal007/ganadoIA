import type { ModuleActionProps } from './module-types';
import { useState, type FormEvent } from 'react';
import { datetimeLocal, text, num, date } from '../../utils/owner-format';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { getFormError } from '../../controllers/form-error.controller';
import { Metrics, Metric, Card, Empty, Table } from './DashboardWidgets';
import { Activity, Beef, Building2, Search } from 'lucide-react';
import styles from './OwnerDashboard.module.css';
import { meterLevel } from '../../utils/owner-format';

export function Movimientos({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [query, setQuery] = useState('');
  const [animalId, setAnimalId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [movementDate, setMovementDate] = useState(() => datetimeLocal(new Date()));
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const selected = data.animals.find((animal) => text(animal.id) === animalId);
  const needle = query.trim().toLocaleLowerCase('es');
  const matches = (animal: Record<string, unknown>) =>
    `${text(animal.code)} ${text(animal.earTag)} ${text(animal.breed)}`
      .toLocaleLowerCase('es')
      .includes(needle);
  const destinations = data.zones.filter((zone) => num(zone.id) !== num(selected?.zoneId));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !destinationId || saving) return;
    const parsed = new Date(movementDate);
    if (!Number.isFinite(parsed.getTime()) || parsed.getTime() > Date.now() + 5 * 60 * 1000) {
      notify({ kind: 'error', message: 'Selecciona una fecha válida que no esté en el futuro.' });
      return;
    }
    setSaving(true);
    try {
      const result = await ownerDashboardApi.createRoleRecord('movements', {
        ranchId: num(data.context?.ranchId),
        animalId: num(selected.id),
        originZoneId: selected.zoneId == null ? null : num(selected.zoneId),
        destinationZoneId: Number(destinationId),
        date: parsed.toISOString(),
        reason: reason.trim(),
      });
      notify({ kind: 'success', message: result.message });
      setAnimalId('');
      setDestinationId('');
      setReason('');
      setMovementDate(datetimeLocal(new Date()));
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <Metrics>
        <Metric label="MOVIMIENTOS" value={String(data.movements.length)} Icon={Activity} />
        <Metric label="ANIMALES" value={String(data.animals.length)} Icon={Beef} />
        <Metric label="ZONAS" value={String(data.zones.length)} Icon={Building2} />
      </Metrics>
      <Card>
        <div className={styles.search}>
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por código, caravana o raza"
            aria-label="Buscar movimientos por código, caravana o raza"
          />
        </div>
        {canWrite && (
          <form className={styles.movementForm} onSubmit={submit}>
            <h2>Registrar movimiento de vacas</h2>
            <div className={styles.formGrid}>
              <label>
                Animal *
                <select
                  required
                  value={animalId}
                  disabled={saving}
                  onChange={(event) => {
                    setAnimalId(event.target.value);
                    setDestinationId('');
                    setMovementDate(datetimeLocal(new Date()));
                  }}
                >
                  <option value="">Selecciona un animal</option>
                  {data.animals
                    .filter((animal) => matches(animal) || text(animal.id) === animalId)
                    .map((animal) => (
                      <option key={text(animal.id)} value={text(animal.id)}>
                        {text(animal.code)} · Caravana {text(animal.earTag)} · {text(animal.breed)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Origen (solo lectura)
                <input readOnly value={text(selected?.zone, 'Sin asignar')} />
              </label>
              <label>
                Zona o corral de destino *
                <select
                  required
                  value={destinationId}
                  disabled={!selected || saving}
                  onChange={(event) => setDestinationId(event.target.value)}
                >
                  <option value="">Selecciona el destino</option>
                  {destinations.map((zone) => (
                    <option key={text(zone.id)} value={text(zone.id)}>
                      {text(zone.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Fecha y hora del movimiento *
                <input
                  type="datetime-local"
                  required
                  value={movementDate}
                  max={datetimeLocal(new Date())}
                  disabled={saving}
                  onChange={(event) => setMovementDate(event.target.value)}
                />
              </label>
              <label>
                Motivo *
                <input
                  required
                  minLength={2}
                  maxLength={255}
                  value={reason}
                  disabled={saving}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            </div>
            <button className={styles.primary} disabled={saving || !selected || !destinationId}>
              <Activity size={18} />
              {saving ? 'Guardando…' : 'Registrar movimiento'}
            </button>
          </form>
        )}
      </Card>
      <Card>
        <h2>Ocupación de zonas</h2>
        <div className={styles.zoneGrid}>
          {data.zones.map((z) => {
            const cap = num(z.capacity),
              occ = num(z.occupancy);
            return (
              <div className={styles.zone} key={text(z.id)}>
                <strong>{text(z.name)}</strong>
                <b>
                  {occ}/{cap || '—'}
                </b>
                <div className={styles.track} data-level={meterLevel(occ, cap)}>
                  <i style={{ width: `${cap ? Math.min(100, (occ / cap) * 100) : 0}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        {!data.zones.length && <Empty label="No hay zonas registradas." />}
      </Card>
      <Card className={styles.tableCard}>
        <h2>Historial</h2>
        <Table
          headers={['ANIMAL', 'ORIGEN', 'DESTINO', 'FECHA', 'MOTIVO']}
          rows={data.movements
            .filter(matches)
            .map((m) => [
              text(m.code),
              text(m.origin),
              text(m.destination),
              date(m.movementDate),
              text(m.reason),
            ])}
        />
      </Card>
    </>
  );
}
