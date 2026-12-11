import type { ModuleActionProps } from './module-types';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { datetimeLocal, text, num, date } from '../../utils/owner-format';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { getFormError } from '../../controllers/form-error.controller';
import { Metrics, Metric, Card, Empty, Table } from './DashboardWidgets';
import { Activity, Beef, Building2, Search } from 'lucide-react';
import styles from './OwnerDashboard.module.css';
import { meterLevel } from '../../utils/owner-format';
import { filterMovementHistory } from '../../../../shared/movement-history';

export function Movimientos({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [query, setQuery] = useState('');
  const [historyZoneId, setHistoryZoneId] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [animalQuery, setAnimalQuery] = useState('');
  const [animalId, setAnimalId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [movementDate, setMovementDate] = useState(() => datetimeLocal(new Date()));
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [openZoneId, setOpenZoneId] = useState<string | null>(null);
  const zoneDialog = useRef<HTMLDialogElement>(null);
  const zoneTitleId = useId();
  const openZone = data.zones.find((zone) => text(zone.id) === openZoneId);
  const zoneAnimals = openZone
    ? data.animals.filter((animal) => text(animal.zoneId) === openZoneId)
    : [];

  useEffect(() => {
    const dialog = zoneDialog.current;
    if (openZone && dialog && !dialog.open) dialog.showModal();
    if (!openZone && dialog?.open) dialog.close();
  }, [openZone]);

  const selected = data.animals.find((animal) => text(animal.id) === animalId);
  const matches = (animal: Record<string, unknown>, search: string) =>
    `${text(animal.code)} ${text(animal.earTag)} ${text(animal.breed)}`
      .toLocaleLowerCase('es')
      .includes(search);
  const historyZone = data.zones.find((zone) => text(zone.id) === historyZoneId);
  const history = filterMovementHistory(data.movements, {
    search: query,
    zoneId: historyZone ? historyZoneId : '',
    zoneName: historyZone ? text(historyZone.name) : undefined,
    from: historyFrom,
    to: historyTo,
  });
  const hasHistoryFilters = Boolean(query.trim() || historyZone || historyFrom || historyTo);
  const animalSearch = animalQuery.trim().toLocaleLowerCase('es');
  const matchingAnimals = data.animals.filter((animal) => matches(animal, animalSearch));
  const animalOptions =
    selected && !matches(selected, animalSearch) ? [selected, ...matchingAnimals] : matchingAnimals;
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
      setAnimalQuery('');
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
      {canWrite && (
        <Card>
          <form className={styles.movementForm} onSubmit={submit}>
            <h2>Registrar movimiento de vacas</h2>
            <div className={styles.search}>
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={animalQuery}
                disabled={saving}
                onChange={(event) => setAnimalQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault();
                }}
                placeholder="Buscar animal por código, caravana o raza"
                aria-label="Buscar animal para registrar el movimiento"
              />
            </div>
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
                  <option value="">
                    {animalOptions.length
                      ? 'Selecciona un animal'
                      : 'No hay animales para seleccionar'}
                  </option>
                  {animalOptions.map((animal) => (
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
            <button
              type="submit"
              className={styles.primary}
              disabled={saving || !selected || !destinationId}
            >
              <Activity size={18} />
              {saving ? 'Guardando…' : 'Registrar movimiento'}
            </button>
          </form>
        </Card>
      )}
      <Card>
        <h2>Ocupación de zonas</h2>
        <div className={styles.zoneGrid}>
          {data.zones.map((z) => {
            const cap = num(z.capacity),
              occ = num(z.occupancy);
            return (
              <button
                type="button"
                className={`${styles.zone} ${styles.zoneOccupancyButton}`}
                key={text(z.id)}
                aria-haspopup="dialog"
                onClick={() => setOpenZoneId(text(z.id))}
              >
                <strong>{text(z.name)}</strong>
                <b>
                  {occ}/{cap || '—'}
                </b>
                <span className={styles.track} data-level={meterLevel(occ, cap)} aria-hidden="true">
                  <i style={{ width: `${cap ? Math.min(100, (occ / cap) * 100) : 0}%` }} />
                </span>
                <small>Ver animales</small>
              </button>
            );
          })}
        </div>
        {!data.zones.length && <Empty label="No hay zonas registradas." />}
        <dialog
          ref={zoneDialog}
          className={styles.zoneAnimalsDialog}
          aria-labelledby={zoneTitleId}
          onClose={() => setOpenZoneId(null)}
        >
          <header className={styles.zoneAnimalsHeader}>
            <h2 id={zoneTitleId}>{text(openZone?.name)}</h2>
            <form method="dialog">
              <button type="submit" className={styles.primary}>
                Cerrar
              </button>
            </form>
          </header>
          {zoneAnimals.length ? (
            <Table
              headers={['CÓDIGO', 'CARAVANA', 'RAZA']}
              rows={zoneAnimals.map((animal) => [
                text(animal.code),
                text(animal.earTag),
                text(animal.breed),
              ])}
            />
          ) : (
            <Empty label="No hay animales en esta zona." />
          )}
        </dialog>
      </Card>
      <Card className={styles.tableCard}>
        <h2>Historial</h2>
        <div className={`${styles.formGrid} ${styles.movementHistoryFilters}`}>
          <label>
            Animal
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Código, caravana o raza"
            />
          </label>
          <label>
            Zona de origen o destino
            <select
              value={historyZone ? historyZoneId : ''}
              onChange={(event) => setHistoryZoneId(event.target.value)}
            >
              <option value="">Todas las zonas</option>
              {data.zones.map((zone) => (
                <option key={text(zone.id)} value={text(zone.id)}>
                  {text(zone.name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Desde
            <input
              type="date"
              value={historyFrom}
              max={historyTo || undefined}
              onChange={(event) => setHistoryFrom(event.target.value)}
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={historyTo}
              min={historyFrom || undefined}
              onChange={(event) => setHistoryTo(event.target.value)}
            />
          </label>
          {hasHistoryFilters && (
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                setQuery('');
                setHistoryZoneId('');
                setHistoryFrom('');
                setHistoryTo('');
              }}
            >
              Limpiar filtros del historial
            </button>
          )}
        </div>
        {historyFrom && historyTo && historyFrom > historyTo ? (
          <Empty label="La fecha Desde debe ser anterior o igual a la fecha Hasta." />
        ) : history.length ? (
          <Table
            headers={['ANIMAL', 'ORIGEN', 'DESTINO', 'FECHA', 'MOTIVO']}
            rows={history.map((m) => [
              text(m.code),
              text(m.origin),
              text(m.destination),
              date(m.movementDate),
              text(m.reason),
            ])}
          />
        ) : (
          <Empty
            label={
              hasHistoryFilters
                ? 'No hay movimientos para estos filtros.'
                : 'No hay movimientos registrados.'
            }
          />
        )}
      </Card>
    </>
  );
}
