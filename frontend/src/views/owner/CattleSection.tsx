import type { OwnerData } from '../../models/owner-dashboard.model';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { num, text, date, money, todayLocal } from '../../utils/owner-format';
import { planItems, planZones, quantity } from '../../models/feeding-plan.model';
import type React from 'react';
import { type ReactNode, useId, useState, useRef, type FormEvent } from 'react';
import { Status, Table, Card, Empty } from './DashboardWidgets';
import styles from './OwnerDashboard.module.css';
import {
  X,
  Wheat,
  FileDown,
  FileUp,
  Download,
  Beef,
  Search,
  SlidersHorizontal,
  Trash2,
  LoaderCircle,
  Save,
} from 'lucide-react';
import { feedingObjectives } from '../../models/feeding-plan.model';
import {
  type CattleRange,
  emptyCattleFilters,
  filterCattle,
  cattleAge,
  cattleNumber,
} from '../../models/cattle-filters.model';
import type { Notice } from './module-types';
import { localCurrency } from '../../models/ranch-account.model';
import { getFormError } from '../../controllers/form-error.controller';
import { validateBirthDate, oldestBirthDate, todayIso } from '../../utils/birth-date';
import { RoleAction } from './RoleAction';
import { sanitizeIdentifier, validateEarTag } from '../../../../shared/ear-tag';

type AnimalInput = {
  earTag: string;
  sex: 'MALE' | 'FEMALE';
  breed: string;
  birthDate?: string;
  initialWeight?: number;
  zoneId?: number;
  estimatedValue?: number;
};

const excelHeaders = [
  'Caravana',
  'Sexo',
  'Raza',
  'FechaNacimiento',
  'PesoInicial',
  'Zona',
  'ValorEstimado',
];

async function saveWorkbook(rows: Record<string, unknown>[], name: string, headers = excelHeaders) {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Ganado');
  XLSX.writeFile(book, name);
}

function AnimalDetail({
  data,
  animal,
  onClose,
}: {
  data: OwnerData;
  animal: Record<string, unknown>;
  onClose: () => void;
}) {
  const plan = data.feedingPlans.find((item) => num(item.id) === num(animal.feedingPlanId));
  const items = planItems(plan);
  const corral = planZones(plan).find((zone) => zone.zoneId === num(animal.zoneId));
  const heads = Math.max(corral?.headcount ?? 1, 1);
  const facts: Array<[string, ReactNode]> = [
    ['Caravana', text(animal.earTag)],
    ['Sexo', animal.sex === 'MALE' ? 'Macho' : 'Hembra'],
    ['Raza', text(animal.breed)],
    ['Nacimiento', date(animal.birthDate)],
    ['Peso', `${text(animal.weight, '0')} kg`],
    ['Zona', text(animal.zone, 'Sin zona')],
    ['Condición', <Status>{text(animal.healthStatus)}</Status>],
    ['Valor estimado', money(animal.estimatedValue)],
  ];
  return (
    <div role="presentation" className={styles.modalBackdrop} onMouseDown={onClose}>
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="animal-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="animal-detail-title">Animal {text(animal.code)}</h2>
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
          <h3>
            <Wheat size={18} />
            Plan de alimentación
          </h3>
          {plan ? (
            <>
              <p>
                <strong>{text(plan.name)}</strong> ·{' '}
                {feedingObjectives.find(([value]) => value === plan.objective)?.[1] ??
                  text(plan.objective)}{' '}
                · <Status>{text(plan.status)}</Status>
              </p>
              <Table
                headers={[
                  'ALIMENTO',
                  'CONSUMO DEL CORRAL/DÍA',
                  'PORCIÓN APROX. POR ANIMAL',
                  'COSTO DEL CORRAL/DÍA',
                ]}
                rows={items.map((item) => [
                  item.name,
                  quantity(item.dailyQuantity, item.unit),
                  quantity(item.dailyQuantity / heads, item.unit),
                  money(item.dailyQuantity * item.unitCost),
                ])}
              />
            </>
          ) : (
            <p className={styles.muted}>
              {animal.zone
                ? `La zona ${text(animal.zone)} no tiene un plan de alimentación asignado.`
                : 'El animal no está asignado a ninguna zona, por eso no recibe un plan.'}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function CattleRangeFilter({
  label,
  integer,
  range,
  error,
  onChange,
}: {
  label: string;
  integer: boolean;
  range: CattleRange;
  error: string;
  onChange: (range: CattleRange) => void;
}) {
  const errorId = useId();
  return (
    <fieldset className={styles.cattleRange}>
      <legend>{label}</legend>
      <div className={styles.cattleRangeInputs}>
        {(['Mínimo', 'Máximo'] as const).map((bound, index) => (
          <input
            key={bound}
            value={range[index]}
            inputMode={integer ? 'numeric' : 'decimal'}
            aria-label={`${label}, ${bound.toLowerCase()}`}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            placeholder={bound}
            onChange={(event) => {
              const next: CattleRange = [...range];
              next[index] = event.target.value;
              onChange(next);
            }}
          />
        ))}
      </div>
      {error && (
        <small id={errorId} className={styles.fieldError}>
          {error}
        </small>
      )}
    </fieldset>
  );
}

export function Ganado({
  data,
  canWrite,
  canManage,
  onChanged,
  notify,
}: {
  data: OwnerData;
  canWrite: boolean;
  canManage: boolean;
  onChanged: () => void;
  notify: (notice: Notice) => void;
}) {
  const [q, setQ] = useState(''),
    [sex, setSex] = useState('ALL'),
    [breed, setBreed] = useState('ALL'),
    [open, setOpen] = useState(false),
    [saving, setSaving] = useState(false),
    [selected, setSelected] = useState<number[]>([]),
    [animalToRemove, setAnimalToRemove] = useState<null | { id: number; code: string }>(null),
    [detail, setDetail] = useState<Record<string, unknown> | null>(null),
    [removing, setRemoving] = useState(false);
  const [importing, setImporting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const breeds = data.breeds.map((item) => text(item.name, '')).filter(Boolean);
  const [filters, setFilters] = useState(emptyCattleFilters);
  const [showFilters, setShowFilters] = useState(false);
  const advancedFiltersId = useId();
  const currency = localCurrency(data);
  const today = todayLocal();
  const { list, categories, ranges, hasFilters } = filterCattle(
    data.animals,
    { search: q, sex, breed, filters },
    today,
    currency,
  );
  const clearFilters = () => {
    setFilters(emptyCattleFilters);
    setQ('');
    setSex('ALL');
    setBreed('ALL');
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
          Zona: text(data.zones[0]?.name, ''),
          ValorEstimado: 0,
        },
      ],
      'plantilla-ganado.xlsx',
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
      'ganado-exportado.xlsx',
      ['Código', ...excelHeaders],
    );
  const create = async (animals: AnimalInput[]) => {
    setSaving(true);
    try {
      const result = await ownerDashboardApi.createAnimals(animals, num(data.context?.ranchId));
      notify({
        kind: 'success',
        message: `${result.created} animal(es) guardado(s) correctamente.`,
      });
      setOpen(false);
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const dateInput = event.currentTarget.elements.namedItem(
      'birthDate',
    ) as HTMLInputElement | null;
    const birthDateError = dateInput?.validity.badInput
      ? 'La fecha de nacimiento está incompleta: complétala o bórrala.'
      : validateBirthDate(text(form.get('birthDate'), ''));
    if (birthDateError) {
      notify({ kind: 'error', message: birthDateError });
      dateInput?.focus();
      return;
    }
    void create([
      {
        earTag: text(form.get('earTag'), ''),
        sex: text(form.get('sex')) as AnimalInput['sex'],
        breed: text(form.get('breed'), ''),
        birthDate: text(form.get('birthDate'), '') || undefined,
        initialWeight: Number(form.get('initialWeight')) || undefined,
        zoneId: Number(form.get('zoneId')) || undefined,
        estimatedValue: form.get('estimatedValue') ? Number(form.get('estimatedValue')) : undefined,
      },
    ]);
  };
  const importExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!selectedFile || importing || saving) return;
    setImporting(true);
    try {
      const { checkCattleWorkbookFile, readCattleWorkbook } =
        await import('../../../../shared/cattle-workbook');
      checkCattleWorkbookFile(selectedFile.name, selectedFile.size);
      const bytes = new Uint8Array(await selectedFile.arrayBuffer());
      await create(readCattleWorkbook(selectedFile.name, bytes, data.zones, validateBirthDate));
    } catch (error) {
      notify({
        kind: 'error',
        message: error instanceof Error ? error.message : 'No se pudo leer el archivo Excel.',
      });
    } finally {
      setImporting(false);
    }
  };
  const removeAnimal = async (mode: 'delete' | 'sold') => {
    if (!animalToRemove) return;
    setRemoving(true);
    try {
      const ranchId = num(data.context?.ranchId);
      const result =
        mode === 'sold'
          ? await ownerDashboardApi.markAnimalSold(animalToRemove.id, ranchId)
          : await ownerDashboardApi.deleteAnimal(animalToRemove.id, ranchId);
      notify({ kind: 'success', message: result.message });
      setAnimalToRemove(null);
      setSelected((current) => current.filter((id) => id !== animalToRemove.id));
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setRemoving(false);
    }
  };
  return (
    <>
      <div className={styles.actions}>
        {canWrite && (
          <button type="button" onClick={downloadTemplate}>
            <FileDown size={17} />
            Descargar plantilla
          </button>
        )}
        {canWrite && (
          <button
            type="button"
            disabled={importing || saving}
            onClick={() => file.current?.click()}
          >
            <FileUp size={17} />
            Importar Excel
          </button>
        )}
        <input ref={file} type="file" accept=".xlsx" hidden onChange={importExcel} />
        <button type="button" onClick={exportExcel}>
          <Download size={17} />
          Exportar Excel
        </button>
        {canWrite && (
          <button type="button" className={styles.primary} onClick={() => setOpen(true)}>
            <Beef size={17} />
            Registrar animal
          </button>
        )}
      </div>
      <Card>
        <div className={styles.cattleFilters}>
          <div className={styles.search}>
            <Search />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por código, caravana o raza"
              aria-label="Buscar ganado"
            />
          </div>
          <select aria-label="Sexo" value={sex} onChange={(e) => setSex(e.target.value)}>
            <option value="ALL">Todos los sexos</option>
            <option value="MALE">Machos</option>
            <option value="FEMALE">Hembras</option>
          </select>
          <select aria-label="Raza" value={breed} onChange={(e) => setBreed(e.target.value)}>
            <option value="ALL">Todas las razas</option>
            {breeds.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <button
            type="button"
            className={styles.cattleFilterButton}
            aria-expanded={showFilters}
            aria-controls={advancedFiltersId}
            onClick={() => setShowFilters((current) => !current)}
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
            {showFilters ? 'Ocultar filtros' : 'Más filtros'}
          </button>
        </div>
        <div id={advancedFiltersId} className={styles.cattleAdvancedFilters} hidden={!showFilters}>
          {ranges.map(({ key, label, integer, error }) => (
            <CattleRangeFilter
              key={key}
              label={label}
              integer={integer}
              range={filters[key]}
              error={error}
              onChange={(range) => setFilters((current) => ({ ...current, [key]: range }))}
            />
          ))}
          {categories.map(({ key, label, all, options }) => (
            <label className={styles.cattleCategory} key={key}>
              {label}
              <select
                value={filters[key]}
                onChange={(event) => {
                  const value = event.target.value;
                  setFilters((current) => ({ ...current, [key]: value }));
                }}
              >
                <option value="">{all}</option>
                {options.map(([value, optionLabel]) => (
                  <option key={value} value={value}>
                    {optionLabel}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {(hasFilters || showFilters) && (
          <div className={styles.cattleFilterFooter}>
            <span className={styles.muted} role="status">
              {list.length} de {data.animals.length} animales
            </span>
            {hasFilters && (
              <button type="button" onClick={clearFilters}>
                Limpiar filtros
              </button>
            )}
          </div>
        )}
      </Card>
      <Card className={styles.tableCard}>
        {list.length ? (
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todos"
                      checked={list.every((animal) => selected.includes(num(animal.id)))}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        const visibleIds = new Set(list.map((animal) => num(animal.id)));
                        setSelected((current) =>
                          checked
                            ? [...new Set([...current, ...visibleIds])]
                            : current.filter((id) => !visibleIds.has(id)),
                        );
                      }}
                    />
                  </th>
                  {[
                    'CÓDIGO',
                    'CARAVANA',
                    'SEXO',
                    'RAZA',
                    'EDAD',
                    'PESO',
                    'ZONA',
                    'ALIMENTACIÓN',
                    'CONDICIÓN',
                    'VALOR',
                    ...(canWrite ? ['ACCIÓN'] : []),
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((a) => {
                  const age = cattleAge(a.birthDate, today);
                  const weight = cattleNumber(a.weight);
                  const value = cattleNumber(a.estimatedValue);
                  return (
                    <tr key={num(a.id)}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${text(a.code)}`}
                          checked={selected.includes(num(a.id))}
                          onChange={(e) =>
                            setSelected(
                              e.target.checked
                                ? [...selected, num(a.id)]
                                : selected.filter((id) => id !== num(a.id)),
                            )
                          }
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.linkButton}
                          title="Ver detalle del animal"
                          onClick={() => setDetail(a)}
                        >
                          {text(a.code)}
                        </button>
                      </td>
                      <td>{text(a.earTag)}</td>
                      <td>{a.sex === 'MALE' ? 'Macho' : 'Hembra'}</td>
                      <td>{text(a.breed)}</td>
                      <td>{age === null ? '—' : `${age} ${age === 1 ? 'año' : 'años'}`}</td>
                      <td>{weight === null ? '—' : `${text(a.weight)} kg`}</td>
                      <td>{text(a.zone)}</td>
                      <td>{text(a.feedingPlan, 'Sin plan')}</td>
                      <td>
                        <Status>{text(a.healthStatus)}</Status>
                      </td>
                      <td>{value === null ? '—' : money(value, currency)}</td>
                      {canWrite && (
                        <td>
                          <div className={styles.rowActions}>
                            <RoleAction
                              inline
                              iconOnly
                              title="Editar animal"
                              path={`records/animals/${text(a.id)}`}
                              method="put"
                              ranchId={num(data.context?.ranchId)}
                              notify={notify}
                              onChanged={onChanged}
                              fields={[
                                {
                                  name: 'code',
                                  label: 'Código',
                                  readOnly: true,
                                  value: text(a.code),
                                },
                                {
                                  name: 'earTag',
                                  label: 'Caravana',
                                  required: true,
                                  value: text(a.earTag),
                                  maxLength: 20,
                                  clean: sanitizeIdentifier,
                                  validate: (value) => validateEarTag(value),
                                },
                                {
                                  name: 'sex',
                                  label: 'Sexo',
                                  required: true,
                                  value: text(a.sex),
                                  options: [
                                    { value: 'MALE', label: 'Macho' },
                                    { value: 'FEMALE', label: 'Hembra' },
                                  ],
                                },
                                {
                                  name: 'breed',
                                  label: 'Raza',
                                  required: true,
                                  value: text(a.breed),
                                  options: breeds.map((value) => ({ value, label: value })),
                                },
                                {
                                  name: 'birthDate',
                                  label: 'Fecha de nacimiento',
                                  type: 'date',
                                  value: String(a.birthDate ?? '').slice(0, 10),
                                },
                                {
                                  name: 'zone',
                                  label: 'Zona actual (solo lectura)',
                                  value: text(a.zone, 'Sin asignar'),
                                  readOnly: true,
                                },
                                {
                                  name: 'estimatedValue',
                                  label: 'Valor estimado',
                                  type: 'number',
                                  value: text(a.estimatedValue, '0'),
                                },
                              ]}
                            />
                            {canManage && (
                              <button
                                className={styles.deleteIconButton}
                                type="button"
                                title="Eliminar o marcar como vendido"
                                aria-label={`Eliminar o marcar como vendido el animal ${text(a.code)}`}
                                onClick={() =>
                                  setAnimalToRemove({ id: num(a.id), code: text(a.code) })
                                }
                              >
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty label="No hay animales que coincidan con los filtros." />
        )}
      </Card>
      {detail && <AnimalDetail data={data} animal={detail} onClose={() => setDetail(null)} />}
      {animalToRemove && (
        <div
          role="presentation"
          className={styles.modalBackdrop}
          onMouseDown={() => !removing && setAnimalToRemove(null)}
        >
          <section
            className={`${styles.modal} ${styles.confirmModal}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-animal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <h2 id="remove-animal-title">Gestionar animal {animalToRemove.code}</h2>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setAnimalToRemove(null)}
                disabled={removing}
              >
                <X />
              </button>
            </header>
            <div className={styles.confirmCopy}>
              <strong>¿Seguro que deseas eliminar este registro de animal?</strong>
              <p>
                También puedes marcarlo como vendido. En ese caso, su valor estimado se registrará
                automáticamente como ingreso en Finanzas.
              </p>
            </div>
            <footer>
              <button type="button" onClick={() => setAnimalToRemove(null)} disabled={removing}>
                Cancelar
              </button>
              <button
                className={styles.saleButton}
                type="button"
                onClick={() => removeAnimal('sold')}
                disabled={removing}
              >
                Marcar como vendido
              </button>
              <button
                className={styles.dangerButton}
                type="button"
                onClick={() => removeAnimal('delete')}
                disabled={removing}
              >
                {removing ? <LoaderCircle className={styles.spin} /> : <Trash2 size={17} />}
                Sí, eliminar
              </button>
            </footer>
          </section>
        </div>
      )}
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
            aria-labelledby="animal-title"
          >
            <header>
              <h2 id="animal-title">Registrar animal</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            <form onSubmit={submit}>
              <div className={styles.formGrid}>
                <label>
                  Caravana *
                  <input
                    name="earTag"
                    required
                    maxLength={20}
                    onInput={(event) => {
                      const el = event.currentTarget;
                      el.value = sanitizeIdentifier(el.value);
                      el.setCustomValidity(validateEarTag(el.value));
                    }}
                  />
                </label>
                <label>
                  Sexo *
                  <select name="sex" required>
                    <option value="MALE">Macho</option>
                    <option value="FEMALE">Hembra</option>
                  </select>
                </label>
                <label>
                  Raza *
                  <select name="breed" required defaultValue="">
                    <option value="" disabled>
                      Selecciona una raza
                    </option>
                    {breeds.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Fecha de nacimiento
                  <input name="birthDate" type="date" min={oldestBirthDate()} max={todayIso()} />
                </label>
                <label>
                  Peso inicial (kg)
                  <input name="initialWeight" type="number" min="10" max="2000" step="0.01" />
                </label>
                <label>
                  Zona actual
                  <select name="zoneId">
                    <option value="">Sin asignar</option>
                    {data.zones.map((z) => (
                      <option value={num(z.id)} key={text(z.id)}>
                        {text(z.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Valor estimado
                  <input name="estimatedValue" type="number" min="0" step="0.01" />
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
                      Guardar animal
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
