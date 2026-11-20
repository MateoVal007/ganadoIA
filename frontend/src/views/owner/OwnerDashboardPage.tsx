import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import type React from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  Beef,
  Bot,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  Download,
  Eye,
  FileDown,
  FileUp,
  FileBarChart,
  HeartPulse,
  Headphones,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  MessageCircle,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  Scale,
  Search,
  Settings,
  SlidersHorizontal,
  Send,
  Save,
  Stethoscope,
  Syringe,
  Trash2,
  TrendingUp,
  UserMinus,
  UserPlus,
  Users,
  Warehouse,
  Wheat,
  X,
  type LucideIcon,
} from 'lucide-react';
import { ownerDashboardApi, type OwnerData } from '../../controllers/owner-dashboard.controller';
import { billingApi, type BillingStatus } from '../../controllers/billing.controller';
import { PlanCard } from '../components/PlanCard';
import { describeLimits, usdPrice } from '../../utils/plan-format';
import { planTheme, planThemeStyle } from '../../utils/plan-theme';
import { useMobileNav } from '../../hooks/useMobileNav';
import { PageSkeleton } from '../components/PageSkeleton';
import logoMark from '../../assets/brand/logo-mark.png';
import { ownerNavigation, type OwnerSection } from '../../models/owner-dashboard.model';
import { authApi } from '../../controllers/auth.controller';
import { persistentSession } from '../../models/session.model';
import type { AuthUser } from '../../models/auth.model';
import { ranchLocations } from '../../models/ranch-locations.model';
import { getFormError, getFormFieldErrors } from '../auth/form-error';
import {
  sanitizeBusinessName,
  validateBusinessName,
  validateRanchSurface,
} from '../../utils/onboarding-validation';
import { setInputValue } from '../../utils/text-input';
import { oldestBirthDate, todayIso, validateBirthDate } from '../../utils/birth-date';
import { FeedbackToast } from '../components/FeedbackToast';
import { ThemeToggle } from '../components/ThemeToggle';
import { ProfileSettings } from '../components/ProfileSettings';
import { SupportCenter } from '../components/SupportCenter';
import { ChatAssistant } from '../components/ChatAssistant';
import { RanchChat } from '../components/RanchChat';
import styles from './OwnerDashboard.module.css';

const icons: Record<OwnerSection, LucideIcon> = {
  dashboard: LayoutDashboard,
  ganado: Beef,
  movimientos: Activity,
  zonas: MapPin,
  pesajes: Scale,
  veterinaria: Stethoscope,
  alimentacion: Wheat,
  inventario: Warehouse,
  finanzas: DollarSign,
  reportes: FileBarChart,
  chat: Bot,
  mensajes: MessageCircle,
  notificaciones: Bell,
  colaboradores: Users,
  campo: ClipboardList,
  suscripcion: CreditCard,
  ranchos: Warehouse,
  perfil: Settings,
  soporte: Headphones,
};
const titles: Record<OwnerSection, [string, string]> = {
  dashboard: ['Panel principal', 'Resumen general de tu operación ganadera'],
  ganado: ['Gestión de Ganado', 'Animales registrados en el rancho activo'],
  movimientos: ['Movimientos y Ubicación', 'Historial de traslados entre zonas y ranchos'],
  zonas: ['Zonas y corrales', 'Administra los espacios y capacidades del rancho'],
  pesajes: ['Control de Pesajes', 'Seguimiento de peso por animal'],
  veterinaria: ['Módulo Veterinario', 'Vacunas y tratamientos registrados'],
  alimentacion: ['Alimentación', 'Planes y registros de alimentación'],
  inventario: ['Inventario', 'Alimentos, medicamentos, vacunas e insumos'],
  finanzas: ['Finanzas', 'Ingresos, gastos y resultados por rancho'],
  reportes: ['Reportes', 'Información consolidada de los módulos'],
  chat: ['Chat de Consultas IA', 'Consulta los datos disponibles de tu rancho'],
  mensajes: ['Chat del rancho', 'Conversa con los integrantes del rancho activo'],
  notificaciones: ['Notificaciones', 'Avisos importantes de tu rancho'],
  colaboradores: ['Colaboradores y Socios', 'Usuarios vinculados a tu organización'],
  campo: ['Reportes de campo', 'Novedades enviadas desde el rancho'],
  suscripcion: ['Mi Suscripción', 'Plan activo y límites contratados'],
  ranchos: ['Mis ranchos', 'Administra los ranchos permitidos por tu plan'],
  perfil: ['Configuración del perfil', 'Administra tus datos personales y preferencias'],
  soporte: ['Centro de soporte', 'Abre consultas y conversa con nuestro equipo'],
};
const empty: OwnerData = {
  context: null,
  ranches: [],
  breeds: [],
  animals: [],
  zones: [],
  weights: [],
  movements: [],
  treatments: [],
  vaccinations: [],
  inventory: [],
  finances: [],
  notifications: [],
  collaborators: [],
  vaccines: [],
  vaccineCatalog: [],
  financialCategories: [],
  fieldReports: [],
  feedingPlans: [],
  feedingRecords: [],
  pendingInvitations: [],
  subscription: null,
};
const text = (v: unknown, f = '—') => (v === null || v === undefined || v === '' ? f : String(v));
const num = (v: unknown) => Number(v ?? 0);
const date = (v: unknown) =>
  v ? new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' }).format(new Date(String(v))) : '—';
const datetimeLocal = (v: unknown) => {
  const parsed = new Date(String(v ?? ''));
  return Number.isNaN(parsed.getTime())
    ? ''
    : new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const todayLocal = () => datetimeLocal(new Date()).slice(0, 10);
const defaultFieldValue = (field: ActionField) =>
  field.value ??
  (field.required && field.type === 'datetime-local'
    ? datetimeLocal(new Date())
    : field.required && field.type === 'date'
      ? todayLocal()
      : undefined);
const money = (v: unknown, c = 'BOB') =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency: c }).format(num(v));
const ranchCountries = [
  { value: 'Bolivia', label: 'Bolivia' },
  { value: 'Argentina', label: 'Argentina' },
  { value: 'México', label: 'México' },
  { value: 'Chile', label: 'Chile' },
];
// Cada cuenta opera en un único país (el de su registro) y lleva sus finanzas en esa moneda.
const localCurrencies: Record<string, string> = {
  Bolivia: 'BOB',
  Argentina: 'ARS',
  México: 'MXN',
  Chile: 'CLP',
};
const accountCountry = (data: OwnerData) =>
  text(data.context?.organizationCountry, persistentSession.user()?.country ?? 'Bolivia');
const localCurrency = (data: OwnerData) => localCurrencies[accountCountry(data)] ?? 'BOB';

const ranchProductionTypes = [
  'Cría',
  'Leche',
  'Engorde',
  'Doble propósito',
  'Mixto',
  'Otro',
  'Cría y engorde',
  'Cría pura',
];

function ranchFields(country: string, ranch?: Record<string, unknown>): ActionField[] {
  const department = text(ranch?.department, '');
  const city = text(ranch?.city, '');
  const subdivisions: Record<string, string[]> =
    ranchLocations[country as keyof typeof ranchLocations] ?? {};
  const departments = Object.keys(subdivisions).map((name) => ({ value: name, label: name }));
  if (department && city && !Object.hasOwn(subdivisions, department))
    departments.push({ value: department, label: department });
  const cities = Object.entries(subdivisions).flatMap(([subdivision, locations]) =>
    locations.map((name) => ({ value: name, label: name, when: subdivision })),
  );
  if (
    department &&
    city &&
    !cities.some((option) => option.value === city && option.when === department)
  )
    cities.push({ value: city, label: city, when: department });
  return [
    {
      name: 'name',
      label: 'Nombre del rancho *',
      required: true,
      value: text(ranch?.ranchName, ''),
      maxLength: 100,
      clean: sanitizeBusinessName,
      validate: (value) => validateBusinessName(value, 'El nombre del rancho'),
    },
    {
      name: 'country',
      label: 'País de la cuenta *',
      required: true,
      value: country,
      options: ranchCountries.filter(({ value }) => value === country),
      validate: (value) => (value === country ? '' : 'Selecciona el país de la cuenta.'),
    },
    {
      name: 'department',
      label: 'Departamento, estado o provincia *',
      required: true,
      value: ranch ? department : undefined,
      options: departments,
      placeholder: 'Selecciona un departamento, estado o provincia',
      validate: (value) =>
        departments.some((option) => option.value === value)
          ? ''
          : 'Selecciona un departamento, estado o provincia válido.',
    },
    {
      name: 'city',
      label: 'Ciudad o municipio *',
      required: true,
      value: ranch ? city : undefined,
      dependsOn: 'department',
      options: cities,
      placeholder: 'Selecciona una ciudad o municipio',
      validate: (value, form) =>
        cities.some((option) => option.value === value && option.when === form.get('department'))
          ? ''
          : 'Selecciona una ciudad o municipio del departamento, estado o provincia.',
    },
    {
      name: 'surface',
      label: 'Superficie (hectáreas, opcional)',
      value: text(ranch?.surface, ''),
      inputMode: 'decimal',
      clean: (value) => value.replace(/,/g, '.'),
      toNumber: true,
      validateDraft: (value) => validateRanchSurface(value, true),
      validate: (value) => validateRanchSurface(value),
    },
    {
      name: 'productionType',
      label: 'Tipo de producción *',
      required: true,
      value: ranch ? text(ranch.productionType, '') : undefined,
      options: ranchProductionTypes.map((value) => ({ value, label: value })),
      placeholder: 'Selecciona un tipo de producción',
      validate: (value) =>
        ranchProductionTypes.includes(value) ? '' : 'Selecciona un tipo de producción válido.',
    },
  ];
}
function Card({
  children,
  className = '',
  ...rest
}: { children: ReactNode; className?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={`${styles.card} ${className}`} {...rest}>
      {children}
    </section>
  );
}
function Metric({
  label,
  value,
  Icon,
  note,
}: {
  label: string;
  value: string;
  Icon: LucideIcon;
  note?: string;
}) {
  return (
    <Card>
      <Icon className={styles.metricIcon} />
      <small>{label}</small>
      <strong className={styles.metricValue}>{value}</strong>
      {note && <span className={styles.muted}>{note}</span>}
    </Card>
  );
}
function Metrics({ children }: { children: ReactNode }) {
  return <div className={styles.metrics}>{children}</div>;
}
function Empty({ label }: { label: string }) {
  return (
    <div className={styles.empty}>
      <Boxes />
      <strong>Sin registros</strong>
      <span>{label}</span>
    </div>
  );
}
type ActionField = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  readOnly?: boolean;
  options?: Array<{ value: string; label: string; when?: string }>;
  value?: string;
  searchable?: boolean;
  multiple?: boolean;
  dependsOn?: string;
  showWhen?: { field: string; value: string; mode?: 'equals' | 'includes' };
  step?: string;
  min?: string;
  max?: string;
  maxLength?: number;
  inputMode?: 'decimal';
  placeholder?: string;
  clean?: (value: string) => string;
  validateDraft?: (value: string) => string;
  toNumber?: boolean;
  validate?: (value: string, form: FormData) => string;
};
const actionDefaults = (fields: ActionField[]) => {
  const values: Record<string, string> = {};
  for (const field of fields) {
    if (field.value !== undefined) values[field.name] = field.value;
    if (!field.options || field.multiple) continue;
    const options = field.dependsOn
      ? field.options.filter((option) => !option.when || option.when === values[field.dependsOn!])
      : field.options;
    values[field.name] = field.value ?? (field.placeholder ? '' : (options[0]?.value ?? ''));
  }
  return values;
};
function RoleAction({
  title,
  path,
  ranchId,
  fields,
  notify,
  onChanged,
  method = 'post',
  inline = false,
  disabled = false,
  iconOnly = false,
}: {
  title: string;
  path: string;
  ranchId: number;
  fields: ActionField[];
  notify: (toast: { kind: 'success' | 'error'; message: string }) => void;
  onChanged: () => void;
  method?: 'post' | 'put';
  inline?: boolean;
  disabled?: boolean;
  iconOnly?: boolean;
}) {
  const ActionIcon = title.startsWith('Editar')
    ? Pencil
    : title.toLowerCase().includes('pesaje')
      ? Scale
      : title.toLowerCase().includes('vacun')
        ? Syringe
        : title.toLowerCase().includes('tratamiento')
          ? HeartPulse
          : title.toLowerCase().includes('animal')
            ? Beef
            : title.toLowerCase().includes('producto')
              ? Package
              : title.toLowerCase().includes('colaborador')
                ? UserPlus
                : title.toLowerCase().includes('rancho')
                  ? Warehouse
                  : Plus;
  const [open, setOpen] = useState(false),
    [saving, setSaving] = useState(false),
    [selections, setSelections] = useState<Record<string, string>>(() => actionDefaults(fields)),
    [multiSelections, setMultiSelections] = useState<Record<string, string[]>>({});
  const formId = useId();
  const acceptedDrafts = useRef<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const validatesFields = fields.some((field) => field.validate);

  const openForm = () => {
    acceptedDrafts.current = {};
    setFieldErrors({});
    setSelections(actionDefaults(fields));
    setMultiSelections({});
    setOpen(true);
  };
  const isVisible = (field: ActionField) => {
    if (!field.showWhen) return true;
    return field.showWhen.mode === 'includes'
      ? (multiSelections[field.showWhen.field] ?? []).includes(field.showWhen.value)
      : selections[field.showWhen.field] === field.showWhen.value;
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    if (validatesFields) {
      const errors: Record<string, string> = {};
      for (const field of fields) {
        const control = form.elements.namedItem(field.name);
        const draftError =
          field.validateDraft && control instanceof HTMLInputElement
            ? control.validationMessage
            : '';
        const error =
          draftError || field.validate?.(String(values.get(field.name) ?? '').trim(), values);
        if (error) errors[field.name] = error;
      }
      setFieldErrors(errors);
      const firstError = Object.keys(errors)[0];
      if (firstError) {
        const input = form.elements.namedItem(firstError);
        if (input instanceof HTMLElement) input.focus();
        return;
      }
    }
    const input: Record<string, unknown> = { ranchId };
    for (const field of fields) {
      if (field.readOnly) continue;
      if (!isVisible(field)) continue;
      if (field.multiple) {
        const selected = values.getAll(field.name).map(String).filter(Boolean);
        if (field.required && !selected.length) {
          notify({ kind: 'error', message: `Selecciona al menos una opción en ${field.label}.` });
          return;
        }
        input[field.name] = selected;
        continue;
      }
      const raw = String(values.get(field.name) ?? '');
      const value = field.clean ? raw.trim() : raw;
      if (!value) continue;
      input[field.name] =
        field.type === 'number' || field.toNumber
          ? Number(value)
          : field.type === 'datetime-local'
            ? new Date(value).toISOString()
            : value;
    }
    if (input.category === '__OTHER__') {
      input.category = String(input.categoryCustom ?? '').trim();
      delete input.categoryCustom;
    }
    // Se registra lo pagado por toda la compra; el sistema guarda el costo por unidad.
    if (path === 'inventory' && input.totalPrice !== undefined) {
      if (!num(input.quantity)) {
        notify({ kind: 'error', message: 'Indica la cantidad para calcular el costo por unidad.' });
        return;
      }
      input.unitCost = Math.round((num(input.totalPrice) / num(input.quantity)) * 100) / 100;
      delete input.totalPrice;
    }
    if (path === 'inventory' && input.category === 'OTHER') {
      input.customCategory = String(input.categoryCustom ?? '').trim();
      delete input.categoryCustom;
    }
    if (Array.isArray(input.treatmentNames)) {
      const custom = String(input.customTreatmentName ?? '').trim();
      input.treatmentNames = input.treatmentNames.map((name) =>
        name === '__OTHER_TREATMENT__' ? custom : name,
      );
      delete input.customTreatmentName;
    }
    setSaving(true);
    try {
      const result = await ownerDashboardApi.createRoleRecord(path, input, method);
      notify({ kind: 'success', message: result.message });
      setOpen(false);
      onChanged();
    } catch (error) {
      const issues = getFormFieldErrors(error);
      const errors = Object.fromEntries(
        fields
          .filter((field) => field.validate && issues[field.name])
          .map((field) => [field.name, issues[field.name]]),
      );
      if (Object.keys(errors).length) setFieldErrors(errors);
      else notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className={inline ? styles.inlineAction : styles.actions}>
        <button
          className={`${styles.primary} ${iconOnly ? styles.iconOnly : ''}`}
          onClick={openForm}
          disabled={disabled}
          aria-label={iconOnly ? title : undefined}
          title={iconOnly ? title : undefined}
        >
          <ActionIcon size={17} />
          {!iconOnly && title}
        </button>
      </div>
      {open && (
        <div className={styles.modalBackdrop} onMouseDown={() => !saving && setOpen(false)}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header>
              <h2>{title}</h2>
              <button aria-label="Cerrar" disabled={saving} onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            <form onSubmit={submit} noValidate={validatesFields}>
              <div className={styles.formGrid}>
                {fields.map((field) => {
                  if (!isVisible(field)) return null;
                  const availableOptions = field.dependsOn
                    ? (field.options ?? []).filter(
                        (option) =>
                          !option.when || option.when === selections[field.dependsOn as string],
                      )
                    : (field.options ?? []);
                  if (field.multiple)
                    return (
                      <fieldset className={styles.choiceField} key={field.name}>
                        <legend>{field.label}</legend>
                        <div className={styles.checkboxList}>
                          {availableOptions.map((option) => (
                            <label key={option.value}>
                              <input
                                type="checkbox"
                                name={field.name}
                                value={option.value}
                                checked={(multiSelections[field.name] ?? []).includes(option.value)}
                                onChange={(event) =>
                                  setMultiSelections((current) => {
                                    const selected = current[field.name] ?? [];
                                    return {
                                      ...current,
                                      [field.name]: event.target.checked
                                        ? [...selected, option.value]
                                        : selected.filter((value) => value !== option.value),
                                    };
                                  })
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    );
                  const error = fieldErrors[field.name];
                  const errorId = `${formId}-${field.name}-error`;
                  const { clean, validate, validateDraft } = field;
                  const validationProps = validate
                    ? {
                        'aria-invalid': Boolean(error),
                        'aria-describedby': error ? errorId : undefined,
                        onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
                          const control = event.currentTarget;
                          if (control instanceof HTMLInputElement) {
                            setInputValue(control, control.value.trim());
                          }
                          if (!control.form) return;
                          const message =
                            (validateDraft && control.validationMessage) ||
                            validate(control.value, new FormData(control.form));
                          setFieldErrors((current) => ({ ...current, [field.name]: message }));
                        },
                      }
                    : {};
                  return (
                    <label key={field.name}>
                      {field.label}
                      {field.options ? (
                        <>
                          {field.searchable && (
                            <div className={styles.search}>
                              <Search size={17} />
                              <input
                                type="search"
                                placeholder="Buscar por código o nombre"
                                onChange={(event) => {
                                  const query = event.target.value.toLowerCase().trim();
                                  const match = availableOptions.find((option) =>
                                    option.label.toLowerCase().includes(query),
                                  );
                                  if (match)
                                    setSelections((current) => ({
                                      ...current,
                                      [field.name]: match.value,
                                    }));
                                }}
                              />
                            </div>
                          )}
                          <select
                            {...validationProps}
                            name={field.name}
                            required={field.required}
                            disabled={validatesFields && saving}
                            value={selections[field.name] ?? ''}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (field.validate) {
                                setFieldErrors((current) => {
                                  const next = { ...current, [field.name]: '' };
                                  for (const dependent of fields) {
                                    if (dependent.dependsOn === field.name)
                                      next[dependent.name] = '';
                                  }
                                  return next;
                                });
                              }
                              setSelections((current) => {
                                const next = { ...current, [field.name]: value };
                                for (const dependent of fields.filter(
                                  (candidate) => candidate.dependsOn,
                                )) {
                                  const options = (dependent.options ?? []).filter(
                                    (option) =>
                                      !option.when || option.when === next[dependent.dependsOn!],
                                  );
                                  if (
                                    dependent.dependsOn === field.name ||
                                    !options.some((option) => option.value === next[dependent.name])
                                  )
                                    next[dependent.name] = dependent.placeholder
                                      ? ''
                                      : (options[0]?.value ?? '');
                                }
                                return next;
                              });
                            }}
                          >
                            {field.placeholder && <option value="">{field.placeholder}</option>}
                            {!field.placeholder && !availableOptions.length && (
                              <option value="">No hay opciones disponibles</option>
                            )}
                            {availableOptions.map((option, optionIndex) => (
                              <option value={option.value} key={`${option.value}-${optionIndex}`}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </>
                      ) : (
                        <input
                          {...validationProps}
                          name={field.name}
                          disabled={validatesFields && saving}
                          inputMode={field.inputMode}
                          maxLength={field.maxLength}
                          onKeyDown={
                            validateDraft
                              ? (event) => {
                                  const control = event.currentTarget;
                                  if (
                                    !control.value &&
                                    control.validity.customError &&
                                    (event.key === 'Backspace' || event.key === 'Delete')
                                  ) {
                                    control.setCustomValidity('');
                                    setFieldErrors((current) => ({ ...current, [field.name]: '' }));
                                  }
                                }
                              : undefined
                          }
                          onInput={
                            clean || validateDraft
                              ? (event) => {
                                  const control = event.currentTarget;
                                  const candidate = clean?.(control.value) ?? control.value;
                                  const draftError = validateDraft?.(candidate) ?? '';
                                  if (draftError) {
                                    setInputValue(
                                      control,
                                      acceptedDrafts.current[field.name] ?? field.value ?? '',
                                    );
                                  } else {
                                    if (validateDraft)
                                      acceptedDrafts.current[field.name] = candidate;
                                    setInputValue(control, candidate);
                                  }
                                  control.setCustomValidity(draftError);
                                  setFieldErrors((current) => ({
                                    ...current,
                                    [field.name]: draftError,
                                  }));
                                }
                              : undefined
                          }
                          readOnly={field.readOnly}
                          type={field.type ?? 'text'}
                          required={field.required}
                          defaultValue={defaultFieldValue(field)}
                          step={field.step ?? (field.type === 'number' ? 'any' : undefined)}
                          min={field.min ?? (field.type === 'number' ? '0' : undefined)}
                          max={field.max}
                        />
                      )}
                      {error && (
                        <small id={errorId} className={styles.fieldError}>
                          {error}
                        </small>
                      )}
                    </label>
                  );
                })}
              </div>
              <footer>
                <button type="button" disabled={saving} onClick={() => setOpen(false)}>
                  Cancelar
                </button>
                <button className={styles.primary} disabled={saving}>
                  {saving ? <LoaderCircle className={styles.spin} /> : <Save size={17} />}Guardar
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (!rows.length)
    return <Empty label="Este módulo todavía no tiene información en la base de datos." />;
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
const statusLabels: Record<string, string> = {
  ACTIVE: 'Activo',
  INVITED: 'Invitación pendiente',
  INACTIVE: 'Inactivo',
  PENDING: 'Pendiente',
  TRIAL: 'Prueba',
  PAYMENT_FAILED: 'Pago rechazado',
  HEALTHY: 'Sana',
  SICK: 'Enferma',
  IN_TREATMENT: 'En tratamiento',
  OBSERVATION: 'En observación',
  SOLD: 'Vendida',
  DEAD: 'Fallecida',
  TRANSFERRED: 'Transferida',
  MISSING: 'Extraviada',
  PLANNED: 'Planificado',
  PAUSED: 'Pausado',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  EXPIRED: 'Vencido',
  OVERDUE: 'Vencida',
  AVAILABLE: 'Disponible',
  LOW_STOCK: 'Bajo stock',
  NEW: 'Nueva',
  IN_REVIEW: 'En revisión',
  WAITING_RESPONSE: 'Esperando respuesta',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
  MALE: 'Macho',
  FEMALE: 'Hembra',
  FOOD: 'Alimento',
  MEDICATION: 'Medicamento',
  VACCINE: 'Vacuna',
  TOOL: 'Herramienta',
  SUPPLY: 'Insumo',
  OTHER: 'Otro',
  INCOME: 'Ingreso',
  EXPENSE: 'Gasto',
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};
const translatedText = (value: unknown) => {
  const raw = text(value);
  return statusLabels[raw.trim().toUpperCase()] ?? raw;
};
const statusTone: Record<string, string> = {
  ACTIVE: 'statusSuccess',
  HEALTHY: 'statusSuccess',
  COMPLETED: 'statusSuccess',
  APPROVED: 'statusSuccess',
  AVAILABLE: 'statusSuccess',
  DISPONIBLE: 'statusSuccess',
  TRIAL: 'statusInfo',
  IN_TREATMENT: 'statusInfo',
  TRANSFERRED: 'statusInfo',
  NEW: 'statusInfo',
  NUEVA: 'statusInfo',
  PENDING: 'statusWarning',
  INVITED: 'statusWarning',
  PLANNED: 'statusWarning',
  OBSERVATION: 'statusWarning',
  LOW_STOCK: 'statusWarning',
  'BAJO STOCK': 'statusWarning',
  SICK: 'statusDanger',
  DEAD: 'statusDanger',
  MISSING: 'statusDanger',
  REJECTED: 'statusDanger',
  EXPIRED: 'statusDanger',
  OVERDUE: 'statusDanger',
  VENCIDO: 'statusDanger',
  CANCELLED: 'statusNeutral',
  PAUSED: 'statusWarning',
  INACTIVE: 'statusNeutral',
  SOLD: 'statusNeutral',
};
function Status({ children }: { children: ReactNode }) {
  const raw = typeof children === 'string' ? children : String(children ?? '');
  const key = raw.trim().toUpperCase();
  return (
    <span className={`${styles.badge} ${styles[statusTone[key] ?? 'statusNeutral']}`}>
      {statusLabels[key] ?? raw}
    </span>
  );
}
type ChartSeries = { label: string; color: string; values: number[] };
// Nivel de ocupación para colorear medidores: verde normal, ámbar cerca del límite, rojo al tope.
const meterLevel = (used: number, limit: number) =>
  limit > 0 ? (used >= limit ? 'full' : used / limit >= 0.85 ? 'high' : undefined) : undefined;
const monthKey = (value: unknown) => {
  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime())
    ? ''
    : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
};
const niceCeiling = (value: number) => {
  if (value <= 0) return 1;
  const exponent = 10 ** Math.floor(Math.log10(value));
  const fraction = value / exponent;
  const step =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return step * exponent;
};
const compactNumber = (value: number) =>
  new Intl.NumberFormat('es-BO', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
type ChartMonth = { key: string; label: string; long: string };
function LineChartPanel({
  series,
  months,
  maximum,
  format,
  yLabel,
}: {
  series: ChartSeries & { id: string };
  months: ChartMonth[];
  maximum: number;
  format: (value: number) => string;
  yLabel: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);
  const width = 820,
    height = 280,
    left = 56,
    right = 24,
    top = 24,
    bottom = 40,
    innerWidth = width - left - right,
    innerHeight = height - top - bottom;
  const ceiling = niceCeiling(maximum);
  const last = Math.max(1, series.values.length - 1);
  const points = series.values.map((value, index) => ({
    x: left + (innerWidth * index) / last,
    y: top + innerHeight - (Math.max(0, value) / ceiling) * innerHeight,
    value,
  }));
  const path = points.reduce((result, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const middle = (previous.x + point.x) / 2;
    return `${result} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const baseline = top + innerHeight;
  const area = `${path} L ${points.at(-1)?.x ?? left} ${baseline} L ${left} ${baseline} Z`;
  const gradientId = `chart-fill-${series.id}`;
  // Traduce un índice de mes a coordenadas en píxeles del marco (sirve con scroll horizontal).
  const locate = (index: number) => {
    const box = svg.current?.getBoundingClientRect();
    const outer = frame.current?.getBoundingClientRect();
    const point = points[index];
    if (!box || !outer || !point) return null;
    return {
      index,
      x: box.left - outer.left + (point.x / width) * box.width,
      y: box.top - outer.top + (point.y / height) * box.height,
    };
  };
  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width;
    const index = Math.min(last, Math.max(0, Math.round(((x - left) / innerWidth) * last)));
    if (index !== hover?.index) setHover(locate(index));
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = hover?.index ?? last;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : Math.min(last, Math.max(0, current + (event.key === 'ArrowRight' ? 1 : -1)));
    setHover(locate(next));
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const active = hover ? points[hover.index] : null;
  const previous = hover && hover.index > 0 ? points[hover.index - 1].value : null;
  const change =
    active && previous !== null
      ? previous
        ? ((active.value - previous) / Math.abs(previous)) * 100
        : null
      : null;
  return (
    <section className={styles.chartPanel}>
      <header>
        <span>
          <i style={{ background: series.color }} />
          {series.label}
        </span>
        <strong>{format(series.values.at(-1) ?? 0)}</strong>
      </header>
      <div
        className={styles.chartFrame}
        ref={frame}
        tabIndex={0}
        role="group"
        aria-label={`${series.label}: usa las flechas para recorrer los meses`}
        onKeyDown={onKeyDown}
        onFocus={() => !hover && setHover(locate(last))}
        onBlur={() => setHover(null)}
      >
        <div className={styles.lineChart}>
          <svg
            ref={svg}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${series.label} de los últimos ${months.length} meses`}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
            style={{ '--series': series.color } as React.CSSProperties}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series.color} stopOpacity="0.16" />
                <stop offset="100%" stopColor={series.color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((ratio) => (
              <g key={ratio} className={styles.gridRow}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={top + innerHeight * ratio}
                  y2={top + innerHeight * ratio}
                />
                <text x={left - 12} y={top + innerHeight * ratio + 4} textAnchor="end">
                  {compactNumber(ceiling * (1 - ratio))}
                </text>
              </g>
            ))}
            {months.map((month, index) => (
              <text
                key={month.key}
                className={hover?.index === index ? styles.activeTick : undefined}
                x={left + (innerWidth * index) / last}
                y={height - 12}
                textAnchor="middle"
              >
                {month.label}
              </text>
            ))}
            <text className={styles.axisLabel} x={left + innerWidth / 2} y={height - 1} textAnchor="middle">Fecha</text>
            <text className={styles.axisLabel} x="12" y={top + innerHeight / 2} textAnchor="middle" transform={`rotate(-90 12 ${top + innerHeight / 2})`}>{yLabel}</text>
            <path className={styles.chartArea} d={area} fill={`url(#${gradientId})`} />
            {active && (
              <line
                className={styles.crosshair}
                x1={active.x}
                x2={active.x}
                y1={top}
                y2={baseline}
              />
            )}
            <path className={styles.chartLine} d={path} pathLength={1} />
            {points.map((point, index) => (
              <circle
                key={index}
                className={hover?.index === index ? styles.activePoint : undefined}
                cx={point.x}
                cy={point.y}
                r={hover?.index === index ? 6 : 4}
                style={{ animationDelay: `${500 + index * 60}ms` }}
              />
            ))}
            <rect
              className={styles.hitArea}
              x={left - 16}
              y={top}
              width={innerWidth + 32}
              height={innerHeight + 8}
            />
          </svg>
        </div>
        {hover && active && (
          <div
            className={styles.chartTooltip}
            data-edge={hover.index === 0 ? 'start' : hover.index === last ? 'end' : undefined}
            style={{ left: hover.x, top: hover.y }}
            role="status"
          >
            <strong>{format(active.value)}</strong>
            <span>
              <i style={{ background: series.color }} />
              {months[hover.index]?.long}
            </span>
            {change !== null && (
              <small data-trend={change > 0 ? 'up' : change < 0 ? 'down' : 'flat'}>
                {change > 0 ? '▲' : change < 0 ? '▼' : '•'}{' '}
                {Math.abs(change).toLocaleString('es-BO', { maximumFractionDigits: 1 })}% vs. mes
                anterior
              </small>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
function RecordScatterPanel({
  title,
  color,
  records,
  format,
  yLabel,
  showTime = false,
}: {
  title: string;
  color: string;
  records: Array<{ date: unknown; value: number; label: string }>;
  format: (value: number) => string;
  yLabel: string;
  showTime?: boolean;
}) {
  const recordDate = (value: unknown) => {
    const day = date(value);
    if (!showTime || !value) return day;
    const time = new Intl.DateTimeFormat('es-BO', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).format(new Date(String(value)));
    return `${day} · ${time}`;
  };
  const [selectedRecord, setSelectedRecord] = useState<{
    date: unknown;
    value: number;
    label: string;
  } | null>(null);
  useEffect(() => {
    if (!selectedRecord) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedRecord(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedRecord]);
  const sorted = [...records]
    .filter((record) => !Number.isNaN(new Date(String(record.date)).getTime()))
    .sort((a, b) => new Date(String(a.date)).getTime() - new Date(String(b.date)).getTime());
  const maximum = Math.max(1, ...sorted.map((record) => record.value));
  const points = sorted.map((record, index) => ({
    x: sorted.length === 1 ? 426 : 56 + (index / (sorted.length - 1)) * 740,
    y: 240 - (record.value / maximum) * 210,
  }));
  return (
    <>
      <section className={styles.chartPanel}>
      <header>
        <span><i style={{ background: color }} />{title} · detalle por registro</span>
        <strong>{sorted.length} punto(s)</strong>
      </header>
      {sorted.length ? (
        <div className={styles.scatterWrap}>
          <svg viewBox="0 0 820 280" role="img" aria-label={`${title}: cada punto es un registro`}>
            {[0, 1, 2, 3, 4].map((tick) => (
              <g key={tick}>
                <line x1="56" x2="796" y1={24 + tick * 54} y2={24 + tick * 54} />
                <text className={styles.tickLabel} x="50" y={28 + tick * 54} textAnchor="end">
                  {format(maximum * (1 - tick / 4))}
                </text>
              </g>
            ))}
            {points.length > 1 && (
              <polyline
                points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                fill="none"
                stroke={color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity="0.75"
              />
            )}
            {sorted.map((record, index) => {
              const point = points[index];
              return (
                <circle
                  key={`${record.label}-${index}`}
                  cx={point?.x}
                  cy={point?.y}
                  r="5"
                  fill={color}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver detalle de ${record.label}, ${format(record.value)}, ${recordDate(record.date)}`}
                  onClick={() => setSelectedRecord(record)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedRecord(record);
                    }
                  }}
                >
                  <title>{`${record.label}: ${format(record.value)} · ${recordDate(record.date)}`}</title>
                </circle>
              );
            })}
            <text className={styles.axisLabel} x="426" y="274" textAnchor="middle">Fecha</text>
            <text className={styles.axisLabel} x="15" y="135" textAnchor="middle" transform="rotate(-90 15 135)">{yLabel}</text>
          </svg>
          <p className={styles.muted}>Cada punto representa un registro individual; haz clic, toca o posa el cursor para ver su detalle.</p>
        </div>
      ) : <Empty label="No hay registros en los últimos seis meses." />}
      </section>
      {selectedRecord && (
        <div className={styles.modalBackdrop} onMouseDown={() => setSelectedRecord(null)}>
          <section
            className={`${styles.modal} ${styles.pointDetailModal}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="point-detail-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <h2 id="point-detail-title">Detalle del registro</h2>
                <span>{title}</span>
              </div>
              <button type="button" aria-label="Cerrar detalle" onClick={() => setSelectedRecord(null)} autoFocus>
                <X />
              </button>
            </header>
            <dl className={styles.pointDetailList}>
              <div><dt>Registro</dt><dd>{selectedRecord.label}</dd></div>
              <div><dt>{yLabel}</dt><dd>{format(selectedRecord.value)}</dd></div>
              <div><dt>{showTime ? 'Fecha y hora' : 'Fecha'}</dt><dd>{recordDate(selectedRecord.date)}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </>
  );
}
function DashboardChart({ data, role }: { data: OwnerData; role: AuthUser['role'] }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showEveryRecord, setShowEveryRecord] = useState(false);
  const [animalSearch, setAnimalSearch] = useState('');
  const animalChoices = data.animals
    .map((animal) => ({
      id: text(animal.id),
      label: `${text(animal.code)} · Caravana ${text(animal.earTag)}`,
    }))
    .filter((animal) => data.weights.some((weight) => text(weight.animalId) === animal.id));
  const normalizedAnimalSearch = animalSearch.trim().toLocaleLowerCase('es');
  const animalMatches = normalizedAnimalSearch
    ? animalChoices.filter((animal) =>
        animal.label.toLocaleLowerCase('es').includes(normalizedAnimalSearch),
      )
    : [];
  const selectedAnimal = animalChoices.find(
    (animal) => animal.label.toLocaleLowerCase('es') === normalizedAnimalSearch,
  ) ?? (animalMatches.length === 1 ? animalMatches[0] : undefined);
  const animalWeightHistory = selectedAnimal
    ? data.weights
        .filter((weight) => text(weight.animalId) === selectedAnimal.id)
        .map((weight) => ({
          date: weight.weighingDate,
          value: num(weight.weight),
          label: selectedAnimal.label,
        }))
    : [];
  const customRange = Boolean(startDate && endDate);
  const inDashboardRange = (value: unknown) => {
    if (!customRange) return true;
    const time = new Date(String(value ?? '')).getTime();
    return !Number.isNaN(time) && time >= new Date(`${startDate}T00:00:00`).getTime() && time <= new Date(`${endDate}T23:59:59.999`).getTime();
  };
  const months = (() => {
    if (customRange) {
      const cursor = new Date(`${startDate}T12:00:00`);
      const limit = new Date(`${endDate}T12:00:00`);
      const result: Date[] = [];
      cursor.setDate(1);
      limit.setDate(1);
      while (cursor <= limit && result.length < 36) {
        result.push(new Date(cursor));
        cursor.setMonth(cursor.getMonth() + 1);
      }
      return result;
    }
    return Array.from({ length: 6 }, (_, index) => {
    const month = new Date();
    month.setDate(1);
    month.setMonth(month.getMonth() - (5 - index));
      return month;
    });
  })().map((month) => {
    return {
      key: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('es-BO', { month: 'short' }).format(month).replace('.', ''),
      long: new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' }).format(month),
    };
  });
  const sumByMonth = (
    rows: Array<Record<string, unknown>>,
    dateField: string,
    valueField?: string,
  ) =>
    months.map(({ key }) =>
      rows
        .filter((row) => monthKey(row[dateField]) === key)
        .reduce((sum, row) => sum + (valueField ? num(row[valueField]) : 1), 0),
    );
  const financeIncome = data.finances.filter((item) => item.type === 'INCOME' && inDashboardRange(item.transactionDate));
  const financeExpense = data.finances.filter((item) => item.type === 'EXPENSE' && inDashboardRange(item.transactionDate));
  const weightsByMonth = months.map(({ key }) => {
    const values = data.weights
      .filter((item) => inDashboardRange(item.weighingDate) && monthKey(item.weighingDate) === key)
      .map((item) => num(item.weight));
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  });
  const availableSeries: Array<ChartSeries & { id: string }> = [];
  if (['RANCH_OWNER', 'CO_OWNER', 'PARTNER'].includes(role)) {
    availableSeries.push(
      {
        id: 'income',
        label: 'Ingresos',
        color: '#188754',
        values: sumByMonth(financeIncome, 'transactionDate', 'amount'),
      },
      {
        id: 'expenses',
        label: 'Gastos',
        color: '#d14343',
        values: sumByMonth(financeExpense, 'transactionDate', 'amount'),
      },
    );
  }
  if (['RANCH_OWNER', 'CO_OWNER', 'VETERINARIAN'].includes(role))
    availableSeries.push(
      {
        id: 'weights',
        label: 'Peso promedio (kg)',
        color: '#2878c8',
        values: weightsByMonth,
      },
      {
        id: 'vaccinations',
        label: 'Vacunaciones',
        color: '#00a7a7',
        values: sumByMonth(data.vaccinations.filter((row) => inDashboardRange(row.applicationDate)), 'applicationDate'),
      },
      {
        id: 'treatments',
        label: 'Tratamientos',
        color: '#8b5fc7',
        values: sumByMonth(data.treatments.filter((row) => inDashboardRange(row.startDate)), 'startDate'),
      },
    );
  if (['RANCH_OWNER', 'CO_OWNER', 'FIELD_COLLABORATOR'].includes(role))
    availableSeries.push({
      id: 'feeding',
      label: 'Planes de alimentación',
      color: '#c57a19',
      values: sumByMonth(data.feedingPlans.filter((row) => inDashboardRange(row.startDate)), 'startDate'),
    });
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    availableSeries
      .slice(0, ['RANCH_OWNER', 'CO_OWNER', 'PARTNER'].includes(role) ? 2 : 1)
      .map((series) => series.id),
  );
  if (!availableSeries.length) return null;
  const selectedSeries = availableSeries.filter((series) => selectedIds.includes(series.id));
  const toggleSeries = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.length === 1
          ? current
          : current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  const financeIds = new Set(['income', 'expenses']);
  const financeOnly = selectedSeries.every((series) => financeIds.has(series.id));
  const maximum = Math.max(1, ...selectedSeries.flatMap((series) => series.values));
  const seriesMaximum = (series: ChartSeries & { id: string }) =>
    financeOnly ? maximum : Math.max(1, ...series.values);
  const formatSeriesValue = (series: ChartSeries & { id: string }, value: number) => {
    if (financeIds.has(series.id)) return `Bs ${value.toLocaleString('es-BO')}`;
    if (series.id === 'weights')
      return `${value.toLocaleString('es-BO', { maximumFractionDigits: 1 })} kg`;
    return value.toLocaleString('es-BO');
  };
  return (
    <Card className={styles.dashboardChart}>
      <div className={styles.chartHeader}>
        <div>
          <h2>Evolución del rancho</h2>
          <p className={styles.muted}>
            {financeOnly
              ? 'Compara valores mensuales en una misma escala.'
              : 'Compara la evolución relativa de indicadores con distintas unidades.'}
          </p>
        </div>
        <div className={styles.chartDateFilters}>
          <label htmlFor="dashboard-start-date">Desde<input id="dashboard-start-date" type="date" value={startDate} max={endDate || todayLocal()} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label htmlFor="dashboard-end-date">Hasta<input id="dashboard-end-date" type="date" value={endDate} min={startDate || undefined} max={todayLocal()} onChange={(event) => setEndDate(event.target.value)} /></label>
          {customRange && <button type="button" onClick={() => { setStartDate(''); setEndDate(''); }}>Restablecer</button>}
        </div>
        <label className={styles.precisionToggle}>
          <input
            type="checkbox"
            checked={showEveryRecord}
            onChange={(event) => setShowEveryRecord(event.target.checked)}
          />
          Mostrar cada registro
        </label>
        <details className={styles.chartSelector}>
          <summary>Indicadores ({selectedSeries.length})</summary>
          <fieldset className={styles.chartChoices}>
            <legend>Indicadores visibles</legend>
            {availableSeries.map((series) => (
              <label key={series.id}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(series.id)}
                  onChange={() => toggleSeries(series.id)}
                />
                <i style={{ background: series.color }} />
                {series.label}
              </label>
            ))}
          </fieldset>
        </details>
      </div>
      <div className={styles.chartStats}>
        {selectedSeries.map((series) => {
          const current = series.values.at(-1) ?? 0;
          const previous = series.values.at(-2) ?? 0;
          const change = previous ? ((current - previous) / previous) * 100 : 0;
          // En gastos y tratamientos, subir no es una buena noticia.
          const upIsBad = series.id === 'expenses' || series.id === 'treatments';
          const tone = change === 0 ? 'flat' : change > 0 !== upIsBad ? 'good' : 'bad';
          const peak = Math.max(1, ...series.values);
          const spark = series.values
            .map((value, index) => {
              const x = (index / Math.max(1, series.values.length - 1)) * 100;
              const y = 26 - (Math.max(0, value) / peak) * 22;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <article key={series.id}>
              <span>
                <i style={{ background: series.color }} />
                {series.label}
              </span>
              <strong>{formatSeriesValue(series, current)}</strong>
              <small data-tone={tone}>
                {change > 0 ? '▲' : change < 0 ? '▼' : '•'}{' '}
                {Math.abs(change).toLocaleString('es-BO', { maximumFractionDigits: 1 })}% frente al
                mes anterior
              </small>
              <svg
                className={styles.sparkline}
                viewBox="0 0 100 30"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline points={spark} style={{ stroke: series.color }} />
              </svg>
            </article>
          );
        })}
      </div>
      <section className={styles.animalHistorySearch} aria-labelledby="animal-history-title">
        <div>
          <h3 id="animal-history-title">Historial de pesajes por vaca</h3>
          <p className={styles.muted}>Busca por código o caravana para revisar la evolución individual.</p>
        </div>
        <label htmlFor="dashboard-animal-search">
          Vaca
          <span>
            <Search size={17} aria-hidden="true" />
            <input
              id="dashboard-animal-search"
              type="search"
              list="dashboard-animal-options"
              value={animalSearch}
              onChange={(event) => setAnimalSearch(event.target.value)}
              placeholder="Código o caravana"
              autoComplete="off"
            />
          </span>
        </label>
        <datalist id="dashboard-animal-options">
          {animalChoices.map((animal) => <option key={animal.id} value={animal.label} />)}
        </datalist>
        {animalSearch && !selectedAnimal && (
          <p className={styles.animalSearchHint}>
            {animalMatches.length
              ? `${animalMatches.length} coincidencias. Sigue escribiendo o selecciona una sugerencia.`
              : 'No hay pesajes asociados a ese código o caravana.'}
          </p>
        )}
      </section>
      {selectedAnimal && (
        <div className={styles.animalHistoryChart}>
          <RecordScatterPanel
            title={`Historial de pesajes · ${selectedAnimal.label}`}
            color="#2878c8"
            records={animalWeightHistory}
            showTime
            format={(value) => `${value.toLocaleString('es-BO', { maximumFractionDigits: 1 })} kg`}
            yLabel="Peso (kg)"
          />
        </div>
      )}
      <div className={styles.chartPanels}>
        {selectedSeries.map((activeSeries) => (
          showEveryRecord && ['weights', 'income', 'expenses'].includes(activeSeries.id) ? (
            <RecordScatterPanel
              key={activeSeries.id}
              showTime={activeSeries.id === 'weights'}
              title={activeSeries.label}
              color={activeSeries.color}
              format={(value) => formatSeriesValue(activeSeries, value)}
              yLabel={activeSeries.id === 'weights' ? 'Peso (kg)' : 'Monto (Bs)'}
              records={(activeSeries.id === 'weights'
                ? data.weights.filter((row) => inDashboardRange(row.weighingDate)).map((row) => ({
                    date: row.weighingDate,
                    value: num(row.weight),
                    label: `${text(row.code)} · Caravana ${text(row.earTag)}`,
                  }))
                : data.finances
                    .filter((row) => inDashboardRange(row.transactionDate))
                    .filter((row) => row.type === (activeSeries.id === 'income' ? 'INCOME' : 'EXPENSE'))
                    .map((row) => ({
                      date: row.transactionDate,
                      value: num(row.amount),
                      label: text(row.category),
                    }))).filter((row) => monthKey(row.date) >= months[0].key)}
            />
          ) : (
            <LineChartPanel
              key={activeSeries.id}
              series={activeSeries}
              months={months}
              maximum={seriesMaximum(activeSeries)}
              format={(value) => formatSeriesValue(activeSeries, value)}
              yLabel={financeIds.has(activeSeries.id) ? 'Monto (Bs)' : activeSeries.id === 'weights' ? 'Peso (kg)' : 'Cantidad'}
            />
          )
        ))}
      </div>
    </Card>
  );
}
function Dashboard({
  data,
  role,
  onSelect,
  onInvitationRespond,
}: {
  data: OwnerData;
  role: AuthUser['role'];
  onSelect: (id: number) => void;
  onInvitationRespond: (id: number, accept: boolean) => void;
}) {
  const unread = data.notifications.filter((n) => !n.isRead).length,
    active = data.treatments.filter((t) => t.status === 'ACTIVE').length;
  return (
    <>
      {data.pendingInvitations.length > 0 && (
        <Card>
          <h2>Invitaciones pendientes</h2>
          <p className={styles.muted}>Confirma si deseas participar en estos ranchos.</p>
          <div className={styles.invitationList}>
            {data.pendingInvitations.map((invitation) => (
              <div className={styles.invitationRow} key={text(invitation.id)}>
                <div>
                  <strong>{text(invitation.ranchName)}</strong>
                  <span>
                    {text(invitation.organizationName)} · {text(invitation.role)}
                  </span>
                </div>
                <div className={styles.invitationActions}>
                  <button
                    type="button"
                    className={styles.rejectInvitation}
                    onClick={() => onInvitationRespond(num(invitation.id), false)}
                  >
                    Rechazar
                  </button>
                  <button
                    type="button"
                    className={styles.primary}
                    onClick={() => onInvitationRespond(num(invitation.id), true)}
                  >
                    <CheckCircle2 size={17} />
                    Aceptar invitación
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      {role !== 'RANCH_OWNER' && role !== 'CO_OWNER' && (
        <Card>
          <h2>Ranchos asignados</h2>
          <p className={styles.muted}>Selecciona el rancho en el que deseas trabajar.</p>
          <div className={styles.zoneGrid}>
            {data.ranches.map((ranch) => (
              <button
                className={styles.zone}
                key={text(ranch.ranchId)}
                onClick={() => onSelect(num(ranch.ranchId))}
              >
                <Warehouse />
                <strong>{text(ranch.ranchName)}</strong>
                <span>{text(ranch.organizationName)}</span>
                <small>
                  {text(ranch.city)} · {text(ranch.country)}
                </small>
              </button>
            ))}
          </div>
        </Card>
      )}
      <Metrics>
        <Metric label="TOTAL ANIMALES" value={String(data.animals.length)} Icon={Beef} />
        <Metric label="EN TRATAMIENTO" value={String(active)} Icon={HeartPulse} />
        <Metric label="ZONAS ACTIVAS" value={String(data.zones.length)} Icon={Building2} />
        <Metric label="ALERTAS SIN LEER" value={String(unread)} Icon={Bell} />
      </Metrics>
      <DashboardChart data={data} role={role} />
      <div className={styles.twoColumns}>
        <Card>
          <h2>Animales recientes</h2>
          <Table
            headers={['CÓDIGO', 'CARAVANA', 'RAZA', 'PESO', 'ZONA', 'ALIMENTACIÓN']}
            rows={data.animals
              .slice(0, 5)
              .map((a) => [
                text(a.code),
                text(a.earTag),
                text(a.breed),
                `${text(a.weight, '0')} kg`,
                text(a.zone),
                text(a.feedingPlan, 'Sin plan'),
              ])}
          />
        </Card>
        <Card>
          <h2>Alertas recientes</h2>
          {data.notifications.length ? (
            data.notifications.slice(0, 5).map((n) => (
              <div className={styles.alert} key={text(n.id)}>
                <Bell size={17} />
                <div>
                  <strong>{text(n.title)}</strong>
                  <span>{text(n.body)}</span>
                </div>
              </div>
            ))
          ) : (
            <Empty label="No existen alertas registradas." />
          )}
        </Card>
      </div>
    </>
  );
}
type Notice = { kind: 'success' | 'error'; message: string };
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
async function saveWorkbook(
  rows: Record<string, unknown>[],
  name: string,
  headers = excelHeaders,
) {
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
    <div className={styles.modalBackdrop} onMouseDown={onClose}>
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="animal-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="animal-detail-title">Animal {text(animal.code)}</h2>
          <button aria-label="Cerrar" onClick={onClose}>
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
type CattleRange = [min: string, max: string];
const emptyCattleRange: CattleRange = ['', ''];
const emptyCattleFilters = {
  age: emptyCattleRange,
  weight: emptyCattleRange,
  estimatedValue: emptyCattleRange,
  zone: '',
  feedingPlan: '',
  healthStatus: '',
};
const cattleCategories = [
  { key: 'zone', label: 'Zona', all: 'Todas las zonas', missing: 'Sin zona' },
  { key: 'feedingPlan', label: 'Alimentación', all: 'Todos los planes', missing: 'Sin plan' },
  {
    key: 'healthStatus',
    label: 'Condición',
    all: 'Todas las condiciones',
    missing: 'Sin condición',
  },
] as const;
const cattleCategoryValue = (value: unknown) => {
  const label = text(value, '').trim();
  return label ? `value:${label}` : 'missing';
};
const cattleNumber = (value: unknown) => {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};
function cattleAge(birthDate: unknown, today: string) {
  if (typeof birthDate !== 'string') return null;
  const birth = birthDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || birth > today) return null;
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return years - (today.slice(5) < birth.slice(5) ? 1 : 0);
}
function parseCattleRange(range: CattleRange, integer: boolean) {
  const pattern = integer ? /^\d+$/ : /^\d+(?:[.,]\d+)?$/;
  const [left, right] = range.map((value) => value.trim());
  const parse = (value: string) =>
    value && pattern.test(value) ? cattleNumber(value.replace(',', '.')) : null;
  const min = parse(left);
  const max = parse(right);
  if ((left && min === null) || (right && max === null))
    return {
      min,
      max,
      error: integer ? 'Ingresa años enteros desde 0.' : 'Ingresa números desde 0.',
    };
  if (min !== null && max !== null && min > max)
    return { min, max, error: 'El máximo debe ser igual o mayor que el mínimo.' };
  return { min, max, error: '' };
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

function Ganado({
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
  const quantities = [
    { key: 'age', label: 'Edad (años)', integer: true },
    { key: 'weight', label: 'Peso (kg)', integer: false },
    { key: 'estimatedValue', label: `Valor estimado (${currency})`, integer: false },
  ] as const;
  const ranges = quantities.map((field) => ({
    ...field,
    ...parseCattleRange(filters[field.key], field.integer),
  }));
  const categories = cattleCategories.map((field) => {
    const options = new Map<string, string>();
    for (const animal of data.animals) {
      const value = animal[field.key];
      const option = cattleCategoryValue(value);
      if (options.has(option)) continue;
      options.set(
        option,
        option === 'missing'
          ? field.missing
          : field.key === 'healthStatus'
            ? translatedText(value)
            : text(value),
      );
    }
    return {
      ...field,
      options: [...options].sort((left, right) => left[1].localeCompare(right[1], 'es')),
    };
  });
  const query = q.trim().toLowerCase();
  const hasFilters =
    Boolean(query) ||
    sex !== 'ALL' ||
    breed !== 'ALL' ||
    cattleCategories.some(({ key }) => Boolean(filters[key])) ||
    quantities.some(({ key }) => filters[key].some((bound) => bound.trim()));
  const list = data.animals.filter(
    (animal) =>
      (sex === 'ALL' || animal.sex === sex) &&
      (breed === 'ALL' || animal.breed === breed) &&
      Object.values(animal).join(' ').toLowerCase().includes(query) &&
      categories.every(
        ({ key }) => !filters[key] || filters[key] === cattleCategoryValue(animal[key]),
      ) &&
      ranges.every(({ key, min, max, error }) => {
        if (error || (min === null && max === null)) return true;
        const value =
          key === 'age' ? cattleAge(animal.birthDate, today) : cattleNumber(animal[key]);
        return value !== null && (min === null || value >= min) && (max === null || value <= max);
      }),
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
    create([
      {
        earTag: text(form.get('earTag'), ''),
        sex: text(form.get('sex')) as AnimalInput['sex'],
        breed: text(form.get('breed'), ''),
        birthDate: text(form.get('birthDate'), '') || undefined,
        initialWeight: Number(form.get('initialWeight')) || undefined,
        zoneId: Number(form.get('zoneId')) || undefined,
        estimatedValue: Number(form.get('estimatedValue')) || undefined,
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
          <button onClick={downloadTemplate}>
            <FileDown size={17} />
            Descargar plantilla
          </button>
        )}
        {canWrite && (
          <button disabled={importing || saving} onClick={() => file.current?.click()}>
            <FileUp size={17} />
            Importar Excel
          </button>
        )}
        <input ref={file} type="file" accept=".xlsx" hidden onChange={importExcel} />
        <button onClick={exportExcel}>
          <Download size={17} />
          Exportar Excel
        </button>
        {canWrite && (
          <button className={styles.primary} onClick={() => setOpen(true)}>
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
              <button aria-label="Cerrar" onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            <form onSubmit={submit}>
              <div className={styles.formGrid}>
                <label>
                  Caravana *<input name="earTag" required maxLength={100} />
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
                  <input name="initialWeight" type="number" min="1" max="2000" step="0.01" />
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
                <button className={styles.primary} disabled={saving}>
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
const zoneTypes = [
  ['GRAZING', 'Pastoreo'],
  ['CORRAL', 'Corral'],
  ['FEEDING', 'Alimentación'],
  ['WATER', 'Agua'],
  ['VETERINARY', 'Veterinaria'],
  ['ISOLATION', 'Aislamiento'],
  ['OTHER', 'Otra'],
] as const;
function Zonas({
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
        <button className={styles.primary} onClick={() => setOpen(true)}>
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
              <button aria-label="Cerrar" onClick={() => setOpen(false)}>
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
                <button className={styles.primary} disabled={saving}>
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
    <div className={styles.modalBackdrop} onMouseDown={onClose}>
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="treatment-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="treatment-detail-title">Tratamiento de {text(treatment.code)}</h2>
          <button aria-label="Cerrar" onClick={onClose}>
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
function Movimientos({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [query, setQuery] = useState('');
  const [animalId, setAnimalId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [movementDate, setMovementDate] = useState(() => datetimeLocal(new Date()));
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const selected = data.animals.find((animal) => text(animal.id) === animalId);
  const needle = query.trim().toLocaleLowerCase('es');
  const matches = (animal: Record<string, unknown>) =>
    `${text(animal.code)} ${text(animal.earTag)} ${text(animal.breed)}`.toLocaleLowerCase('es').includes(needle);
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
        ranchId: num(data.context?.ranchId), animalId: num(selected.id),
        originZoneId: selected.zoneId == null ? null : num(selected.zoneId),
        destinationZoneId: Number(destinationId), date: parsed.toISOString(), reason: reason.trim(),
      });
      notify({ kind: 'success', message: result.message });
      setAnimalId(''); setDestinationId(''); setReason('');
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
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por código, caravana o raza" aria-label="Buscar movimientos por código, caravana o raza" />
        </div>
        {canWrite && (
          <form className={styles.movementForm} onSubmit={submit}>
            <h2>Registrar movimiento de vacas</h2>
            <div className={styles.formGrid}>
              <label>Animal *
                <select required value={animalId} disabled={saving} onChange={(event) => {
                  setAnimalId(event.target.value); setDestinationId(''); setMovementDate(datetimeLocal(new Date()));
                }}>
                  <option value="">Selecciona un animal</option>
                  {data.animals.filter((animal) => matches(animal) || text(animal.id) === animalId).map((animal) =>
                    <option key={text(animal.id)} value={text(animal.id)}>{text(animal.code)} · Caravana {text(animal.earTag)} · {text(animal.breed)}</option>)}
                </select>
              </label>
              <label>Origen (solo lectura)<input readOnly value={text(selected?.zone, 'Sin asignar')} /></label>
              <label>Zona o corral de destino *
                <select required value={destinationId} disabled={!selected || saving} onChange={(event) => setDestinationId(event.target.value)}>
                  <option value="">Selecciona el destino</option>
                  {destinations.map((zone) => <option key={text(zone.id)} value={text(zone.id)}>{text(zone.name)}</option>)}
                </select>
              </label>
              <label>Fecha y hora del movimiento *<input type="datetime-local" required value={movementDate}
                max={datetimeLocal(new Date())} disabled={saving} onChange={(event) => setMovementDate(event.target.value)} /></label>
              <label>Motivo *<input required minLength={2} maxLength={255} value={reason} disabled={saving}
                onChange={(event) => setReason(event.target.value)} /></label>
            </div>
            <button className={styles.primary} disabled={saving || !selected || !destinationId}>
              <Activity size={18} />{saving ? 'Guardando…' : 'Registrar movimiento'}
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
          rows={data.movements.filter(matches).map((m) => [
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
type ModuleActionProps = {
  data: OwnerData;
  canWrite: boolean;
  onChanged: () => void;
  notify: (toast: { kind: 'success' | 'error'; message: string }) => void;
};
const animalOptions = (data: OwnerData) =>
  data.animals.map((a) => ({
    value: text(a.id),
    label: `${text(a.code)} · Caravana ${text(a.earTag)}`,
  }));
function Pesajes({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [query, setQuery] = useState('');
  const avg = data.weights.length
    ? data.weights.reduce((s, w) => s + num(w.weight), 0) / data.weights.length
    : 0;
  const normalizedQuery = query.trim().toLocaleLowerCase('es');
  const visibleWeights = data.weights.filter((weight) =>
    `${text(weight.code)} ${text(weight.earTag)}`.toLocaleLowerCase('es').includes(normalizedQuery),
  );
  return (
    <>
      <Metrics>
        <Metric label="PESAJES" value={String(data.weights.length)} Icon={Scale} />
        <Metric label="PESO PROMEDIO" value={`${avg.toFixed(1)} kg`} Icon={TrendingUp} />
      </Metrics>
      <Card className={styles.tableCard}>
        <h2>Historial de pesajes</h2>
        <div className={styles.search}>
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar vaca por código o caravana"
            aria-label="Buscar pesajes por código o caravana"
          />
        </div>
        <Table
          headers={[
            'CÓDIGO',
            'FECHA',
            'PESO',
            'MÉTODO',
            'RESPONSABLE',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={visibleWeights.map((w) => [
            text(w.code),
            date(w.weighingDate),
            `${text(w.weight)} kg`,
            text(w.method),
            text(w.responsible),
            ...(canWrite
              ? [
                  <RoleAction
                    inline
                    title="Editar pesaje"
                    path={`weights/${text(w.id)}`}
                    method="put"
                    ranchId={num(data.context?.ranchId)}
                    notify={notify}
                    onChanged={onChanged}
                    fields={[
                      {
                        name: 'weight',
                        label: 'Peso (kg)',
                        type: 'number',
                        step: '0.01',
                        max: '2000',
                        required: true,
                        value: text(w.weight),
                      },
                      {
                        name: 'date',
                        label: 'Fecha y hora',
                        type: 'datetime-local',
                        required: true,
                        value: datetimeLocal(new Date()),
                      },
                      {
                        name: 'method',
                        label: 'Método de pesaje',
                        value: text(w.method, ''),
                        options: [
                          { value: 'Báscula ganadera', label: 'Báscula ganadera' },
                          { value: 'Cinta bovinométrica', label: 'Cinta bovinométrica' },
                          { value: 'Estimación visual', label: 'Estimación visual' },
                          { value: 'Otro', label: 'Otro' },
                        ],
                      },
                    ]}
                  />,
                ]
              : []),
          ])}
        />
      </Card>
    </>
  );
}
function Veterinaria({ data, canWrite, onChanged, notify }: ModuleActionProps) {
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
            className={mode === 'vaccine' ? styles.selectedAction : ''}
            onClick={() => setMode('vaccine')}
          >
            Vacunaciones
          </button>
          <button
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
const feedingObjectives = [
  ['MAINTENANCE', 'Mantenimiento'],
  ['GROWTH', 'Crecimiento'],
  ['FATTENING', 'Engorde'],
  ['REPRODUCTION', 'Reproducción'],
  ['MILK', 'Leche'],
  ['RECOVERY', 'Recuperación'],
  ['OTHER', 'Otro'],
] as const;
const feedingStatuses = [
  ['ACTIVE', 'Activo'],
  ['PAUSED', 'Pausado'],
  ['COMPLETED', 'Finalizado'],
  ['CANCELLED', 'Cancelado'],
] as const;
type FeedingItem = {
  inventoryItemId: number;
  name: string;
  unit: string;
  dailyQuantity: number;
  unitCost: number;
};
type FeedingZone = { zoneId: number; name: string; headcount: number };
// mysql2 entrega las columnas JSON ya parseadas, pero se acepta texto por seguridad.
const jsonList = <T,>(value: unknown): T[] => {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string' && value)
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  return [];
};
const planItems = (plan?: Record<string, unknown>) =>
  jsonList<FeedingItem>(plan?.items).map((item) => ({
    ...item,
    inventoryItemId: num(item.inventoryItemId),
    dailyQuantity: num(item.dailyQuantity),
    unitCost: num(item.unitCost),
  }));
const planZones = (plan?: Record<string, unknown>) =>
  jsonList<FeedingZone>(plan?.zones).map((zone) => ({
    ...zone,
    zoneId: num(zone.zoneId),
    headcount: num(zone.headcount),
  }));
const planHeadcount = (plan: Record<string, unknown>) =>
  planZones(plan).reduce((sum, zone) => sum + zone.headcount, 0);
// La cantidad del plan es por corral; los corrales vacíos no consumen.
const feedingZoneCount = (plan: Record<string, unknown>) =>
  planZones(plan).filter((zone) => zone.headcount > 0).length;
const quantity = (value: number, unit = '') =>
  `${new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 }).format(value)} ${unit}`.trim();
/** Consumo diario total por producto de los planes activos del rancho. */
function dailyConsumptionByItem(data: OwnerData) {
  const totals = new Map<number, number>();
  for (const plan of data.feedingPlans) {
    if (plan.status !== 'ACTIVE') continue;
    const corrals = feedingZoneCount(plan);
    for (const item of planItems(plan))
      totals.set(
        item.inventoryItemId,
        (totals.get(item.inventoryItemId) ?? 0) + item.dailyQuantity * corrals,
      );
  }
  return totals;
}
// Mismos límites que valida el backend: ración diaria realista para un bovino.
const massToKg: Record<string, number> = { mg: 0.000001, g: 0.001, kg: 1, t: 1000 };
const volumeToL: Record<string, number> = { mL: 0.001, L: 1, gal: 3.785 };
const cleanLimit = (value: number) => Number(value.toPrecision(6));
function cattleRationRange(unit: string) {
  if (massToKg[unit])
    return { min: cleanLimit(0.02 / massToKg[unit]), max: cleanLimit(80 / massToKg[unit]) };
  if (volumeToL[unit])
    return { min: cleanLimit(0.02 / volumeToL[unit]), max: cleanLimit(150 / volumeToL[unit]) };
  return { min: 0.01, max: 10 };
}
const feedableInventory = (data: OwnerData) =>
  data.inventory.filter((item) => !['MEDICATION', 'VACCINE', 'TOOL'].includes(text(item.category)));
function FeedingPlanForm({
  data,
  plan,
  onClose,
  onSaved,
  notify,
}: {
  data: OwnerData;
  plan?: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
  notify: (notice: Notice) => void;
}) {
  const foods = feedableInventory(data);
  const [rows, setRows] = useState(() =>
    plan
      ? planItems(plan).map((item) => ({
          inventoryItemId: String(item.inventoryItemId),
          dailyQuantity: String(item.dailyQuantity),
        }))
      : [{ inventoryItemId: text(foods[0]?.id, ''), dailyQuantity: '' }],
  );
  const [zoneIds, setZoneIds] = useState<number[]>(() =>
    planZones(plan).map((zone) => zone.zoneId),
  );
  const [foodSearch, setFoodSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const selectedZones = data.zones.filter((zone) => zoneIds.includes(num(zone.id)));
  const populated = selectedZones.filter((zone) => num(zone.occupancy) > 0);
  const headcount = selectedZones.reduce((sum, zone) => sum + num(zone.occupancy), 0);
  const normalizedFoodSearch = foodSearch.trim().toLocaleLowerCase();
  const filteredFoods = foods.filter((item) =>
    `${text(item.name)} ${text(item.code)}`.toLocaleLowerCase().includes(normalizedFoodSearch),
  );
  const updateRow = (index: number, change: Partial<(typeof rows)[number]>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const items = rows
      .filter((row) => row.inventoryItemId && Number(row.dailyQuantity) > 0)
      .map((row) => ({
        inventoryItemId: Number(row.inventoryItemId),
        dailyQuantity: Number(row.dailyQuantity),
      }));
    if (!items.length) {
      notify({ kind: 'error', message: 'Agrega al menos un alimento con su ración diaria.' });
      return;
    }
    for (const item of items) {
      const food = foods.find((candidate) => num(candidate.id) === item.inventoryItemId);
      const unit = text(food?.unit, '');
      const range = cattleRationRange(unit);
      if (item.dailyQuantity < range.min) {
        notify({
          kind: 'error',
          message: `El consumo de ${text(food?.name)} debe ser de al menos ${quantity(range.min, unit)} por corral al día.`,
        });
        return;
      }
      const crowded = populated.find(
        (zone) => item.dailyQuantity > range.max * num(zone.occupancy),
      );
      if (crowded) {
        notify({
          kind: 'error',
          message: `${text(crowded.name)} tiene ${num(crowded.occupancy)} animal(es): el consumo de ${text(food?.name)} no puede superar ${quantity(range.max * num(crowded.occupancy), unit)} al día.`,
        });
        return;
      }
    }
    const totalKg = items.reduce((sum, item) => {
      const unit = text(foods.find((f) => num(f.id) === item.inventoryItemId)?.unit, '');
      return sum + item.dailyQuantity * (massToKg[unit] ?? 0);
    }, 0);
    const overfed = populated.find((zone) => totalKg > 80 * num(zone.occupancy));
    if (overfed) {
      notify({
        kind: 'error',
        message: `El plan suma ${quantity(totalKg, 'kg')} al día y ${text(overfed.name)} tiene ${num(overfed.occupancy)} animal(es); un bovino no consume más de 80 kg diarios.`,
      });
      return;
    }
    if (!zoneIds.length) {
      notify({ kind: 'error', message: 'Selecciona al menos una zona o corral para el plan.' });
      return;
    }
    const optional = (name: string) => text(form.get(name), '') || undefined;
    const input = {
      ranchId: num(data.context?.ranchId),
      name: text(form.get('name'), ''),
      objective: text(form.get('objective')),
      startDate: optional('startDate'),
      endDate: optional('endDate'),
      description: optional('description'),
      status: plan ? optional('status') : undefined,
      items,
      zoneIds,
    };
    setSaving(true);
    try {
      const result = plan
        ? await ownerDashboardApi.createRoleRecord(`feeding-plans/${text(plan.id)}`, input, 'put')
        : await ownerDashboardApi.createRoleRecord('feeding-plans', input);
      notify({ kind: 'success', message: result.message });
      onSaved();
      onClose();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className={styles.modalBackdrop} onMouseDown={() => !saving && onClose()}>
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feeding-plan-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="feeding-plan-title">
            {plan ? 'Editar plan de alimentación' : 'Registrar plan de alimentación'}
          </h2>
          <button aria-label="Cerrar" onClick={onClose}>
            <X />
          </button>
        </header>
        <form onSubmit={submit}>
          <div className={styles.formGrid}>
            <label>
              Nombre del plan *
              <input
                name="name"
                required
                minLength={2}
                maxLength={150}
                defaultValue={text(plan?.name, '')}
                placeholder="Ej. Engorde corral norte"
              />
            </label>
            <label>
              Objetivo *
              <select name="objective" required defaultValue={text(plan?.objective, 'MAINTENANCE')}>
                {feedingObjectives.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fecha inicial
              <input
                name="startDate"
                type="date"
                defaultValue={String(plan?.startDate ?? '').slice(0, 10)}
              />
            </label>
            <label>
              Fecha final
              <input
                name="endDate"
                type="date"
                defaultValue={String(plan?.endDate ?? '').slice(0, 10)}
              />
            </label>
            {plan && (
              <label>
                Estado
                <select name="status" defaultValue={text(plan.status, 'ACTIVE')}>
                  {feedingStatuses.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={styles.fullField}>
              Descripción
              <textarea
                name="description"
                maxLength={2000}
                rows={2}
                defaultValue={text(plan?.description, '')}
              />
            </label>
            <fieldset className={styles.choiceField}>
              <legend>Consumo diario por corral *</legend>
              {foods.length ? (
                <div className={styles.feedingRows}>
                  <div className={styles.search}>
                    <Search size={18} aria-hidden="true" />
                    <input
                      type="search"
                      value={foodSearch}
                      onChange={(event) => setFoodSearch(event.target.value)}
                      placeholder="Buscar alimento por nombre o código"
                      aria-label="Buscar alimento"
                    />
                  </div>
                  {normalizedFoodSearch && (
                    <div
                      className={styles.foodSuggestions}
                      role="listbox"
                      aria-label="Sugerencias de alimentos"
                    >
                      {filteredFoods.length ? (
                        filteredFoods.map((item) => {
                          const isAdded = rows.some((row) => row.inventoryItemId === text(item.id));
                          return (
                            <div
                              className={styles.foodSuggestion}
                              role="option"
                              key={text(item.id)}
                            >
                              <span>
                                <strong>{text(item.name)}</strong>
                                <small>
                                  Código: {text(item.code, '—')} · Stock{' '}
                                  {quantity(num(item.quantity), text(item.unit, ''))}
                                </small>
                              </span>
                              <button
                                type="button"
                                disabled={isAdded}
                                onClick={() => {
                                  setRows((current) => [
                                    ...current,
                                    { inventoryItemId: text(item.id), dailyQuantity: '' },
                                  ]);
                                  setFoodSearch('');
                                }}
                              >
                                <Plus size={16} />
                                {isAdded ? 'Agregado' : 'Agregar'}
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <p>No se encontraron alimentos con ese nombre o código.</p>
                      )}
                    </div>
                  )}
                  {rows.map((row, index) => {
                    const food = foods.find((item) => text(item.id) === row.inventoryItemId);
                    const rowFoods = filteredFoods.some(
                      (item) => text(item.id) === row.inventoryItemId,
                    )
                      ? filteredFoods
                      : food
                        ? [food, ...filteredFoods]
                        : filteredFoods;
                    const unit = text(food?.unit, '');
                    const range = cattleRationRange(unit);
                    const perCorral = Number(row.dailyQuantity);
                    const perDay = perCorral * populated.length;
                    const perAnimal = populated.map((zone) => perCorral / num(zone.occupancy));
                    return (
                      <div className={styles.feedingRow} key={index}>
                        <select
                          aria-label="Alimento del inventario"
                          value={row.inventoryItemId}
                          onChange={(event) =>
                            updateRow(index, { inventoryItemId: event.target.value })
                          }
                        >
                          {rowFoods.map((item) => (
                            <option value={text(item.id)} key={text(item.id)}>
                              {text(item.name)} · stock{' '}
                              {quantity(num(item.quantity), text(item.unit, ''))}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label="Consumo diario por corral"
                          type="number"
                          min={range.min}
                          step="any"
                          required
                          value={row.dailyQuantity}
                          placeholder={`Por corral al día (${unit})`}
                          onChange={(event) =>
                            updateRow(index, { dailyQuantity: event.target.value })
                          }
                        />
                        <button
                          type="button"
                          className={styles.deleteIconButton}
                          aria-label="Quitar alimento"
                          disabled={rows.length === 1}
                          onClick={() =>
                            setRows((current) => current.filter((_, i) => i !== index))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                        <span className={styles.cellSecondary}>
                          {perDay > 0
                            ? `${populated.length} corral(es) consumen ${quantity(perDay, unit)}/día · ≈ ${quantity(Math.min(...perAnimal), unit)}${perAnimal.length > 1 && Math.max(...perAnimal) !== Math.min(...perAnimal) ? ` a ${quantity(Math.max(...perAnimal), unit)}` : ''} por animal · el stock alcanza ${Math.floor(num(food?.quantity) / perDay)} día(s)`
                            : `Cantidad que consume cada corral por día. Marca corrales con animales para ver cuánto le toca a cada vaca (un bovino come entre ${quantity(range.min, unit)} y ${quantity(range.max, unit)}).`}
                        </span>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    className={styles.addRowButton}
                    disabled={
                      !filteredFoods.some(
                        (item) => !rows.some((row) => row.inventoryItemId === text(item.id)),
                      )
                    }
                    onClick={() =>
                      setRows((current) => [
                        ...current,
                        {
                          inventoryItemId: text(
                            filteredFoods.find(
                              (item) =>
                                !current.some((row) => row.inventoryItemId === text(item.id)),
                            )?.id,
                            '',
                          ),
                          dailyQuantity: '',
                        },
                      ])
                    }
                  >
                    <Plus size={16} />
                    Agregar alimento
                  </button>
                </div>
              ) : (
                <p className={styles.muted}>
                  Primero registra alimentos en el Inventario para poder armar el plan.
                </p>
              )}
            </fieldset>
            <fieldset className={styles.choiceField}>
              <legend>Zonas o corrales que reciben el plan *</legend>
              {data.zones.length ? (
                <div className={styles.checkboxList}>
                  {data.zones.map((zone) => {
                    const id = num(zone.id);
                    const takenBy =
                      zone.feedingPlanId && num(zone.feedingPlanId) !== num(plan?.id)
                        ? text(zone.feedingPlan)
                        : '';
                    return (
                      <label key={id} title={takenBy ? `Ya tiene el plan ${takenBy}` : undefined}>
                        <input
                          type="checkbox"
                          disabled={Boolean(takenBy)}
                          checked={zoneIds.includes(id)}
                          onChange={(event) =>
                            setZoneIds((current) =>
                              event.target.checked
                                ? [...current, id]
                                : current.filter((value) => value !== id),
                            )
                          }
                        />
                        <span>
                          {text(zone.name)} · {num(zone.occupancy)} animal(es)
                          {takenBy && (
                            <small className={styles.cellSecondary}>Plan: {takenBy}</small>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className={styles.muted}>El rancho todavía no tiene zonas o corrales.</p>
              )}
            </fieldset>
          </div>
          <p className={styles.muted}>
            Cada corral con animales consume la cantidad indicada todos los días y se descuenta del
            inventario. Animales en los corrales elegidos: {headcount}.
          </p>
          <footer>
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className={styles.primary} disabled={saving || !foods.length}>
              {saving ? <LoaderCircle className={styles.spin} /> : <Save size={17} />}Guardar
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
function Alimentacion({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const currentUserId = persistentSession.user()?.id;
  const [editing, setEditing] = useState<Record<string, unknown> | 'new' | null>(null);
  const active = data.feedingPlans.filter((plan) => plan.status === 'ACTIVE');
  const fedAnimals = active.reduce((sum, plan) => sum + planHeadcount(plan), 0);
  const dailyCost = active.reduce(
    (sum, plan) =>
      sum +
      planItems(plan).reduce((total, item) => total + item.dailyQuantity * item.unitCost, 0) *
        feedingZoneCount(plan),
    0,
  );
  const consumption = dailyConsumptionByItem(data);
  const coverage = data.inventory.filter((item) => consumption.has(num(item.id)));
  return (
    <>
      {canWrite && (
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => setEditing('new')}>
            <Wheat size={17} />
            Registrar plan de alimentación
          </button>
        </div>
      )}
      <Metrics>
        <Metric label="PLANES ACTIVOS" value={String(active.length)} Icon={Wheat} />
        <Metric
          label="ZONAS CON PLAN"
          value={String(data.zones.filter((zone) => zone.feedingPlanId).length)}
          Icon={MapPin}
        />
        <Metric label="ANIMALES ALIMENTADOS" value={String(fedAnimals)} Icon={Beef} />
        <Metric label="COSTO DIARIO" value={money(dailyCost)} Icon={DollarSign} />
      </Metrics>
      <Card className={styles.tableCard}>
        <h2>Planes de alimentación</h2>
        <Table
          headers={[
            'PLAN',
            'OBJETIVO',
            'ZONAS · ANIMALES',
            'CONSUMO POR CORRAL/DÍA',
            'INICIO',
            'FIN',
            'ESTADO',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={data.feedingPlans.map((plan) => {
            const zones = planZones(plan),
              items = planItems(plan);
            return [
              <strong>{text(plan.name)}</strong>,
              feedingObjectives.find(([value]) => value === plan.objective)?.[1] ??
                text(plan.objective),
              zones.length ? (
                <div className={styles.feedingChips}>
                  {zones.map((zone) => (
                    <span className={styles.feedingChip} key={zone.zoneId}>
                      {zone.name} · {zone.headcount}
                    </span>
                  ))}
                </div>
              ) : (
                'Todo el rancho'
              ),
              items.length
                ? items.map((item) => (
                    <span className={styles.cellSecondary} key={item.inventoryItemId}>
                      {item.name}: {quantity(item.dailyQuantity, item.unit)}
                    </span>
                  ))
                : '—',
              date(plan.startDate),
              date(plan.endDate),
              <Status>{text(plan.status)}</Status>,
              ...(canWrite && num(plan.createdBy) === currentUserId
                ? [
                    <button
                      className={`${styles.primary} ${styles.iconOnly}`}
                      title="Editar plan"
                      aria-label={`Editar plan ${text(plan.name)}`}
                      onClick={() => setEditing(plan)}
                    >
                      <Pencil size={17} />
                    </button>,
                  ]
                : canWrite
                  ? ['—']
                  : []),
            ];
          })}
        />
      </Card>
      <div className={styles.twoColumns}>
        <Card>
          <h2>Cobertura de alimentos</h2>
          <Table
            headers={['ALIMENTO', 'STOCK', 'CONSUMO/DÍA', 'ALCANZA PARA']}
            rows={coverage.map((item) => {
              const perDay = consumption.get(num(item.id)) ?? 0,
                days = perDay > 0 ? Math.floor(num(item.quantity) / perDay) : null;
              return [
                text(item.name),
                quantity(num(item.quantity), text(item.unit, '')),
                quantity(perDay, text(item.unit, '')),
                days === null ? (
                  '—'
                ) : (
                  <Status>{days <= 3 ? 'Bajo stock' : `${days} día(s)`}</Status>
                ),
              ];
            })}
          />
        </Card>
        <Card>
          <h2>Consumo registrado</h2>
          <Table
            headers={['FECHA', 'ZONA', 'ALIMENTO', 'CANTIDAD', 'COSTO']}
            rows={data.feedingRecords
              .slice(0, 30)
              .map((record) => [
                date(`${text(record.recordDate)}T00:00:00`),
                text(record.zone),
                text(record.item),
                quantity(num(record.quantity), text(record.unit, '')),
                money(record.cost),
              ])}
          />
        </Card>
      </div>
      {editing && (
        <FeedingPlanForm
          data={data}
          plan={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={onChanged}
          notify={notify}
        />
      )}
    </>
  );
}
const inventoryCategories = [{ value: 'FOOD', label: 'Alimento' }];
const inventoryUnits = [
  ['kg', 'Kilogramo (kg)'],
  ['g', 'Gramo (g)'],
  ['mg', 'Miligramo (mg)'],
  ['t', 'Tonelada (t)'],
  ['L', 'Litro (L)'],
  ['mL', 'Mililitro (mL)'],
  ['m', 'Metro (m)'],
  ['cm', 'Centímetro (cm)'],
  ['m²', 'Metro cuadrado (m²)'],
  ['m³', 'Metro cúbico (m³)'],
  ['unidad', 'Unidad'],
  ['dosis', 'Dosis'],
  ['tableta', 'Tableta'],
  ['cápsula', 'Cápsula'],
  ['ampolla', 'Ampolla'],
  ['vial', 'Vial'],
  ['frasco', 'Frasco'],
  ['bolsa', 'Bolsa'],
  ['saco', 'Saco'],
  ['paquete', 'Paquete'],
  ['caja', 'Caja'],
  ['rollo', 'Rollo'],
  ['par', 'Par'],
  ['gal', 'Galón (gal)'],
].map(([value, label]) => ({ value, label }));
// Conserva unidades antiguas escritas a mano que no estén en la lista.
const unitOptions = (current: string) =>
  !current || inventoryUnits.some((unit) => unit.value === current)
    ? inventoryUnits
    : [...inventoryUnits, { value: current, label: current }];
function Inventario({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const low = data.inventory.filter((i) => num(i.quantity) < num(i.minimumStock)).length;
  const currentUserId = persistentSession.user()?.id;
  const consumption = dailyConsumptionByItem(data);
  return (
    <>
      {canWrite && (
        <RoleAction
          title="Agregar producto"
          path="inventory"
          ranchId={num(data.context?.ranchId)}
          notify={notify}
          onChanged={onChanged}
          fields={[
            { name: 'code', label: 'Código', required: true },
            { name: 'name', label: 'Producto', required: true },
            {
              name: 'category',
              label: 'Categoría',
              required: true,
              options: inventoryCategories,
            },
            {
              name: 'unit',
              label: 'Unidad',
              required: true,
              options: inventoryUnits,
            },
            { name: 'quantity', label: 'Cantidad', type: 'number', required: true },
            { name: 'minimumStock', label: 'Stock mínimo', type: 'number' },
            { name: 'totalPrice', label: 'Precio total de la compra', type: 'number' },
          ]}
        />
      )}
      <Metrics>
        <Metric label="PRODUCTOS" value={String(data.inventory.length)} Icon={Package} />
        <Metric label="BAJO STOCK" value={String(low)} Icon={AlertTriangle} />
      </Metrics>
      <Card className={styles.tableCard}>
        <Table
          headers={[
            'CÓDIGO',
            'PRODUCTO',
            'CATEGORÍA',
            'CANTIDAD',
            'CONSUMO/DÍA',
            'MÍNIMO',
            'COSTO',
            'ESTADO',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={data.inventory.map((i) => {
            const isLow = num(i.quantity) < num(i.minimumStock);
            return [
              text(i.code),
              text(i.name),
              translatedText(i.category),
              `${text(i.quantity)} ${text(i.unit, '')}`,
              consumption.get(num(i.id)) ? (
                <>
                  {quantity(consumption.get(num(i.id)) ?? 0, text(i.unit, ''))}
                  <span className={styles.cellSecondary}>
                    Alcanza {Math.floor(num(i.quantity) / (consumption.get(num(i.id)) ?? 1))} día(s)
                  </span>
                </>
              ) : (
                '—'
              ),
              text(i.minimumStock),
              money(i.unitCost),
              <Status>{isLow ? 'Bajo stock' : 'Disponible'}</Status>,
              ...(canWrite && num(i.createdBy) === currentUserId
                ? [
                    <RoleAction
                      inline
                      title="Editar producto"
                      path={`records/inventory/${text(i.id)}`}
                      method="put"
                      ranchId={num(data.context?.ranchId)}
                      notify={notify}
                      onChanged={onChanged}
                      fields={[
                        { name: 'code', label: 'Código', required: true, value: text(i.code) },
                        { name: 'name', label: 'Producto', required: true, value: text(i.name) },
                        {
                          name: 'category',
                          label: 'Categoría',
                          required: true,
                          value: 'FOOD',
                          options: inventoryCategories,
                        },
                        {
                          name: 'unit',
                          label: 'Unidad',
                          required: true,
                          value: text(i.unit, 'kg'),
                          options: unitOptions(text(i.unit, '')),
                        },
                        {
                          name: 'quantity',
                          label: 'Cantidad actual',
                          type: 'number',
                          required: true,
                          value: String(num(i.quantity)),
                        },
                        {
                          name: 'minimumStock',
                          label: 'Stock mínimo',
                          type: 'number',
                          value: String(num(i.minimumStock)),
                        },
                        {
                          name: 'unitCost',
                          label: 'Costo unitario',
                          type: 'number',
                          value: String(num(i.unitCost)),
                        },
                        {
                          name: 'description',
                          label: 'Descripción',
                          value: text(i.description, ''),
                        },
                      ]}
                    />,
                  ]
                : canWrite
                  ? ['—']
                  : []),
            ];
          })}
        />
      </Card>
    </>
  );
}
function Finanzas({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const currentUserId = persistentSession.user()?.id;
  const income = data.finances
      .filter((f) => f.type === 'INCOME')
      .reduce((s, f) => s + num(f.amount), 0),
    expense = data.finances
      .filter((f) => f.type === 'EXPENSE')
      .reduce((s, f) => s + num(f.amount), 0),
    standardCategories = [
      ...[
        'Venta de ganado',
        'Venta de leche',
        'Venta de productos',
        'Servicios prestados',
        'Subsidios y apoyos',
        'Reembolsos',
        'Otros ingresos',
      ].map((label) => ({ value: label, label, when: 'INCOME' })),
      ...[
        'Alimentación',
        'Veterinaria y medicamentos',
        'Nómina',
        'Transporte',
        'Mantenimiento',
        'Infraestructura',
        'Servicios',
        'Compra de ganado',
        'Seguros',
        'Impuestos',
        'Equipamiento',
        'Otros gastos',
      ].map((label) => ({ value: label, label, when: 'EXPENSE' })),
    ],
    existingCategories = data.financialCategories.map((category) => ({
      value: text(category.name),
      label: text(category.name),
      when: text(category.type),
    })),
    categoryOptions = [...existingCategories, ...standardCategories]
      .filter(
        (option, index, all) =>
          all.findIndex(
            (item) =>
              item.value.toLocaleLowerCase() === option.value.toLocaleLowerCase() &&
              item.when === option.when,
          ) === index,
      )
      .concat([
        { value: '__OTHER__', label: 'Otros (escribir nueva categoría)', when: 'INCOME' },
        { value: '__OTHER__', label: 'Otros (escribir nueva categoría)', when: 'EXPENSE' },
      ]);
  return (
    <>
      {canWrite && (
        <RoleAction
          title="Registrar movimiento"
          path="finances"
          ranchId={num(data.context?.ranchId)}
          notify={notify}
          onChanged={onChanged}
          fields={[
            {
              name: 'type',
              label: 'Tipo',
              required: true,
              options: [
                { value: 'INCOME', label: 'Ingreso' },
                { value: 'EXPENSE', label: 'Gasto' },
              ],
            },
            {
              name: 'category',
              label: 'Categoría',
              required: true,
              dependsOn: 'type',
              options: categoryOptions,
            },
            {
              name: 'categoryCustom',
              label: 'Nueva categoría',
              required: true,
              showWhen: { field: 'category', value: '__OTHER__' },
            },
            { name: 'amount', label: 'Monto', type: 'number', required: true },
            {
              name: 'currency',
              label: 'Moneda (local de tu cuenta)',
              required: true,
              value: localCurrency(data),
              options: [{ value: localCurrency(data), label: localCurrency(data) }],
            },
            { name: 'date', label: 'Fecha y hora', type: 'datetime-local', required: true },
            { name: 'description', label: 'Descripción' },
          ]}
        />
      )}
      <Metrics>
        <Metric label="INGRESOS" value={money(income)} Icon={TrendingUp} />
        <Metric label="GASTOS" value={money(expense)} Icon={DollarSign} />
        <Metric label="RESULTADO NETO" value={money(income - expense)} Icon={Activity} />
      </Metrics>
      <Card className={styles.tableCard}>
        <Table
          headers={[
            'FECHA',
            'CATEGORÍA',
            'TIPO',
            'DESCRIPCIÓN',
            'MONTO',
            ...(canWrite ? ['ACCIÓN'] : []),
          ]}
          rows={data.finances.map((f) => [
            date(f.transactionDate),
            translatedText(f.category),
            translatedText(f.type),
            text(f.description),
            money(f.amount, text(f.currency, 'BOB')),
            ...(canWrite && num(f.createdBy) === currentUserId
              ? [
                  <RoleAction
                    inline
                    title="Editar movimiento"
                    path={`records/finances/${text(f.id)}`}
                    method="put"
                    ranchId={num(data.context?.ranchId)}
                    notify={notify}
                    onChanged={onChanged}
                    fields={[
                      {
                        name: 'type',
                        label: 'Tipo',
                        required: true,
                        value: text(f.type),
                        options: [
                          { value: 'INCOME', label: 'Ingreso' },
                          { value: 'EXPENSE', label: 'Gasto' },
                        ],
                      },
                      {
                        name: 'category',
                        label: 'Categoría',
                        required: true,
                        value: text(f.category),
                      },
                      {
                        name: 'amount',
                        label: 'Monto',
                        type: 'number',
                        required: true,
                        value: text(f.amount),
                      },
                      {
                        name: 'currency',
                        label: 'Moneda (local de tu cuenta)',
                        required: true,
                        value: localCurrency(data),
                        options: [{ value: localCurrency(data), label: localCurrency(data) }],
                      },
                      {
                        name: 'date',
                        label: 'Fecha y hora',
                        type: 'datetime-local',
                        required: true,
                        value: datetimeLocal(f.transactionDate),
                      },
                      { name: 'description', label: 'Descripción', value: text(f.description, '') },
                    ]}
                  />,
                ]
              : canWrite
                ? ['—']
                : []),
          ])}
        />
      </Card>
    </>
  );
}
type ReportSection = {
  title: string;
  headers: string[];
  rows: string[][];
};
type ReportDatum = { label: string; value: number };
type ReportChartData = {
  module: string;
  title: string;
  kind?: 'bar' | 'donut';
  data: ReportDatum[];
  money?: boolean;
};
const safeHtml = (value: unknown) =>
  text(value, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
function printReport(title: string, ranch: string, sections: ReportSection[], charts: ReportChartData[] = []) {
  const popup = window.open('', '_blank');
  if (!popup) return;
  popup.opener = null;
  const isGeneralReport = sections.length > 1;
  const chartHtml = (visual: ReportChartData) => {
    const visible = visual.data.filter((item) => item.value > 0).slice(0, 8);
    const total = visible.reduce((sum, item) => sum + item.value, 0);
    let progress = 0;
    const gradient = visible.map((item, index) => {
      const start = total ? (progress / total) * 100 : 0;
      progress += item.value;
      const end = total ? (progress / total) * 100 : 0;
      return `${reportPalette[index % reportPalette.length]} ${start}% ${end}%`;
    }).join(',');
    if (!visible.length) return `<section class="chart"><h2>${safeHtml(visual.title)}</h2><p class="count">Sin datos para el periodo seleccionado.</p></section>`;
    if (visual.kind === 'donut') return `<section class="chart"><h2>${safeHtml(visual.title)}</h2><div class="donut-layout"><div class="donut" style="background:conic-gradient(${gradient})"><span>${safeHtml(visual.money ? money(total) : total)}</span></div><div class="legend">${visible.map((item, index) => `<div><i style="background:${reportPalette[index % reportPalette.length]}"></i><span>${safeHtml(item.label)}</span><b>${safeHtml(visual.money ? money(item.value) : item.value)}</b></div>`).join('')}</div></div></section>`;
    const peak = Math.max(1, ...visible.map((item) => item.value));
    return `<section class="chart"><h2>${safeHtml(visual.title)}</h2><div class="bars">${visible.map((item, index) => `<div><span>${safeHtml(item.label)}</span><i style="width:${(item.value / peak) * 100}%;background:${reportPalette[index % reportPalette.length]}"></i><b>${safeHtml(visual.money ? money(item.value) : item.value)}</b></div>`).join('')}</div><div class="axis"><span>Categoría</span><span>${visual.money ? 'Monto (Bs)' : 'Cantidad'}</span></div></section>`;
  };
  const content = sections
    .map((section) => {
      const moduleName = section.title === 'Zonas y corrales' ? 'Zonas' : section.title;
      const sectionCharts = isGeneralReport
        ? charts.filter((visual) => visual.module === moduleName).map(chartHtml).join('')
        : '';
      return `<section><h2>${safeHtml(section.title)}</h2><p class="count">${section.rows.length} registro(s)</p>
      <div class="table"><table><thead><tr>${section.headers.map((h) => `<th>${safeHtml(h)}</th>`).join('')}</tr></thead>
      <tbody>${section.rows.length ? section.rows.map((row) => `<tr>${row.map((cell) => `<td>${safeHtml(cell)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${section.headers.length}">Sin registros disponibles</td></tr>`}</tbody></table></div></section>${sectionCharts}`;
    })
    .join('');
  const standaloneCharts = isGeneralReport ? '' : charts.map(chartHtml).join('');
  popup.document
    .write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${safeHtml(title)}</title><style>
    @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{max-width:1500px;margin:0 auto;padding:24px clamp(18px,4vw,64px);font:12px Arial,sans-serif;color:#17352c;background:#f7f9f8}header,section{background:#fff}header{padding:22px 24px 16px;border:1px solid #d7e1dc;border-radius:12px;margin-bottom:24px;box-shadow:inset 0 -3px #14683f}h1{margin:0 0 7px;font-size:25px}h2{margin:0;padding:20px 20px 3px;font-size:17px;color:#14683f}.meta,.count{color:#6a625b}.count{padding:0 20px}.bars{padding:16px 20px}.bars div{display:grid;grid-template-columns:minmax(120px,220px) 1fr minmax(55px,auto);gap:8px;align-items:center;margin:7px 0}.bars i{height:13px;border-radius:99px}.axis{display:flex;padding:0 20px 14px;justify-content:space-between;color:#6a625b;font-size:10px;font-weight:bold}.donut-layout{display:flex;align-items:center;justify-content:center;gap:34px;padding:18px 24px 24px}.donut{width:150px;height:150px;border-radius:50%;display:grid;place-items:center;position:relative}.donut:after{content:'';position:absolute;width:82px;height:82px;border-radius:50%;background:#fff}.donut span{position:relative;z-index:1;font-size:18px;font-weight:700}.legend{min-width:260px}.legend div{display:grid;grid-template-columns:12px 1fr auto;gap:8px;align-items:center;margin:9px 0}.legend i{width:12px;height:12px;border-radius:50%}.table{margin:0 20px 20px;overflow:auto;border:1px solid #ddd6cd;border-radius:8px}table{border-collapse:collapse;width:100%;table-layout:auto}th,td{padding:9px 12px;border-bottom:1px solid #e5ded6;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f3f6f4;font-size:10px;text-transform:uppercase}section{max-width:1320px;margin:0 auto 24px;padding-bottom:1px;border:1px solid #d7e1dc;border-radius:12px;break-inside:avoid}@media(max-width:700px){body{padding:12px}.table{margin:0 10px 12px}h2,.count{padding-left:10px;padding-right:10px}.donut-layout{align-items:flex-start;flex-direction:column}}@media print{body{max-width:none;padding:0;background:#fff}header,section{border-left:0;border-right:0}.table{overflow:visible}}
  </style></head><body><header><h1>${safeHtml(title)}</h1><div class="meta">${safeHtml(ranch)} · Generado ${safeHtml(new Date().toLocaleString('es-BO'))}</div></header>${standaloneCharts}${content}<script>window.onload=()=>setTimeout(()=>window.print(),150)</script></body></html>`);
  popup.document.close();
}
async function downloadReport(title: string, ranch: string, sections: ReportSection[], charts: ReportChartData[] = []) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const document = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = document.internal.pageSize.getWidth();
  let cursor = 18;
  document.setTextColor(20, 104, 63);
  document.setFontSize(20);
  document.text(title, pageWidth / 2, cursor, { align: 'center' });
  cursor += 8;
  document.setTextColor(92, 105, 98);
  document.setFontSize(9);
  document.text(
    `${ranch} · Generado ${new Date().toLocaleString('es-BO')}`,
    pageWidth / 2,
    cursor,
    {
      align: 'center',
    },
  );
  cursor += 9;
  const isGeneralReport = sections.length > 1;
  const addChart = (visual: ReportChartData) => {
    const visible = visual.data.filter((item) => item.value > 0).slice(0, 8);
    if (!visible.length) return;
    if (cursor + 68 > 190) { document.addPage(); cursor = 16; }
    const canvas = window.document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 360;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.font = '600 22px Arial';
    context.fillStyle = '#17352c';
    if (visual.kind === 'donut') {
      const total = visible.reduce((sum, item) => sum + item.value, 0);
      let angle = -Math.PI / 2;
      visible.forEach((item, index) => {
        const next = angle + (item.value / total) * Math.PI * 2;
        context.beginPath();
        context.moveTo(185, 180);
        context.arc(185, 180, 125, angle, next);
        context.closePath();
        context.fillStyle = reportPalette[index % reportPalette.length];
        context.fill();
        angle = next;
      });
      context.beginPath();
      context.arc(185, 180, 67, 0, Math.PI * 2);
      context.fillStyle = '#ffffff';
      context.fill();
      context.fillStyle = '#17352c';
      context.textAlign = 'center';
      context.fillText(visual.money ? money(total) : String(total), 185, 188);
      context.textAlign = 'left';
      visible.forEach((item, index) => {
        const y = 55 + index * 34;
        context.fillStyle = reportPalette[index % reportPalette.length];
        context.fillRect(390, y - 16, 18, 18);
        context.fillStyle = '#17352c';
        context.fillText(item.label.slice(0, 30), 422, y);
        context.textAlign = 'right';
        context.fillText(visual.money ? money(item.value) : String(item.value), 850, y);
        context.textAlign = 'left';
      });
    } else {
      const peak = Math.max(1, ...visible.map((item) => item.value));
      visible.forEach((item, index) => {
        const y = 30 + index * 31;
        context.fillStyle = '#17352c';
        context.fillText(item.label.slice(0, 22), 10, y + 18);
        context.fillStyle = reportPalette[index % reportPalette.length];
        context.fillRect(250, y, (item.value / peak) * 500, 20);
        context.fillStyle = '#17352c';
        context.fillText(visual.money ? money(item.value) : String(item.value), 770, y + 18);
      });
    }
    document.setTextColor(20, 104, 63);
    document.setFontSize(12);
    document.text(visual.title, 14, cursor);
    document.addImage(canvas.toDataURL('image/png'), 'PNG', 14, cursor + 4, 135, 54);
    cursor += 64;
  };
  if (!isGeneralReport) charts.forEach(addChart);
  cursor += 4;
  for (const section of sections) {
    if (cursor > 175) {
      document.addPage();
      cursor = 16;
    }
    document.setTextColor(20, 104, 63);
    document.setFontSize(13);
    document.text(section.title, 14, cursor);
    document.setTextColor(92, 105, 98);
    document.setFontSize(8);
    document.text(`${section.rows.length} registro(s)`, pageWidth - 14, cursor, { align: 'right' });
    autoTable(document, {
      startY: cursor + 3,
      head: [section.headers],
      body: section.rows.length ? section.rows : [['Sin registros disponibles']],
      margin: { left: 14, right: 14 },
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [23, 53, 44] },
      headStyles: { fillColor: [20, 104, 63], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 248, 246] },
    });
    cursor =
      ((document as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursor + 15) + 12;
    if (isGeneralReport) {
      const moduleName = section.title === 'Zonas y corrales' ? 'Zonas' : section.title;
      charts.filter((visual) => visual.module === moduleName).forEach(addChart);
    }
  }
  const pages = document.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    document.setPage(page);
    document.setFontSize(8);
    document.setTextColor(110, 120, 115);
    document.text(`Página ${page} de ${pages}`, pageWidth / 2, 202, { align: 'center' });
  }
  const filename = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  document.save(`${filename || 'reporte'}.pdf`);
}
const reportPalette = ['#188754', '#d9a441', '#2878c8', '#8b5fc7', '#d14343', '#00a7a7', '#7a684f'];
const groupReportRows = (
  rows: Array<Record<string, unknown>>,
  field: string,
  fallback = 'Sin especificar',
): ReportDatum[] => {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const label = translatedText(row[field]) || fallback;
    totals.set(label, (totals.get(label) ?? 0) + 1);
  });
  return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};
function ReportVisual({ title, data, kind = 'bar', valueLabel = (value: number) => String(value) }: { title: string; data: ReportDatum[]; kind?: 'bar' | 'donut'; valueLabel?: (value: number) => string }) {
  const visible = data.filter((item) => item.value > 0).slice(0, 8);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  let cursor = 0;
  const gradient = visible.map((item, index) => {
    const start = total ? (cursor / total) * 100 : 0;
    cursor += item.value;
    const end = total ? (cursor / total) * 100 : 0;
    return `${reportPalette[index % reportPalette.length]} ${start}% ${end}%`;
  }).join(', ');
  return (
    <Card className={styles.reportVisualCard}>
      <h2>{title}</h2>
      {!visible.length ? <Empty label="Sin datos para el periodo seleccionado." /> : kind === 'donut' ? (
        <div className={styles.reportDonutLayout}>
          <div className={styles.reportDonut} style={{ background: `conic-gradient(${gradient})` }}><span>{valueLabel(total)}</span></div>
          <div className={styles.reportLegend}>{visible.map((item, index) => <span key={item.label}><i style={{ background: reportPalette[index % reportPalette.length] }} />{item.label}<strong>{valueLabel(item.value)}</strong></span>)}</div>
        </div>
      ) : (
        <div>{visible.map((item) => <div className={styles.reportBar} key={item.label}><span title={item.label}>{item.label}</span><i style={{ width: `${Math.max(...visible.map((entry) => entry.value)) ? (item.value / Math.max(...visible.map((entry) => entry.value))) * 100 : 0}%` }} /><strong>{valueLabel(item.value)}</strong></div>)}</div>
      )}
    </Card>
  );
}
function Reportes({ data }: { data: OwnerData }) {
  const now = new Date();
  const [endDate, setEndDate] = useState(todayLocal());
  const [startDate, setStartDate] = useState(() => {
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    return datetimeLocal(start).slice(0, 10);
  });
  const inRange = (value: unknown) => {
    const time = new Date(String(value ?? '')).getTime();
    if (Number.isNaN(time)) return false;
    return time >= new Date(`${startDate}T00:00:00`).getTime() && time <= new Date(`${endDate}T23:59:59.999`).getTime();
  };
  const reportData = {
    ...data,
    movements: data.movements.filter((row) => inRange(row.movementDate)),
    weights: data.weights.filter((row) => inRange(row.weighingDate)),
    vaccinations: data.vaccinations.filter((row) => inRange(row.applicationDate)),
    treatments: data.treatments.filter((row) => inRange(row.startDate)),
    feedingPlans: data.feedingPlans.filter((row) => !row.startDate || inRange(row.startDate)),
    finances: data.finances.filter((row) => inRange(row.transactionDate)),
  };
  const rangeStart = new Date(`${startDate}T00:00:00`).getTime();
  const rangeEnd = new Date(`${endDate}T23:59:59.999`).getTime();
  const rangeDuration = Math.max(86_400_000, rangeEnd - rangeStart + 1);
  const previousStart = rangeStart - rangeDuration;
  const previousEnd = rangeStart - 1;
  const inPreviousRange = (value: unknown) => {
    const time = new Date(String(value ?? '')).getTime();
    return !Number.isNaN(time) && time >= previousStart && time <= previousEnd;
  };
  const sections: ReportSection[] = [
    {
      title: 'Ganado',
      headers: ['Código', 'Caravana', 'Sexo', 'Raza', 'Peso', 'Zona', 'Estado'],
      rows: reportData.animals.map((a) => [
        text(a.code),
        text(a.earTag),
        translatedText(a.sex),
        text(a.breed),
        `${text(a.weight)} kg`,
        text(a.zone),
        translatedText(a.healthStatus),
      ]),
    },
    {
      title: 'Zonas y corrales',
      headers: ['Zona', 'Tipo', 'Capacidad', 'Ocupación'],
      rows: reportData.zones.map((z) => [
        text(z.name),
        text(z.zoneType),
        text(z.capacity),
        text(z.occupancy),
      ]),
    },
    {
      title: 'Movimientos',
      headers: ['Animal', 'Origen', 'Destino', 'Fecha', 'Motivo'],
      rows: reportData.movements.map((m) => [
        text(m.code),
        text(m.origin),
        text(m.destination),
        date(m.movementDate),
        text(m.reason),
      ]),
    },
    {
      title: 'Pesajes',
      headers: ['Animal', 'Fecha', 'Peso', 'Método', 'Responsable'],
      rows: reportData.weights.map((w) => [
        text(w.code),
        date(w.weighingDate),
        `${text(w.weight)} kg`,
        text(w.method),
        text(w.responsible),
      ]),
    },
    {
      title: 'Vacunaciones',
      headers: ['Animal', 'Vacuna', 'Aplicación', 'Dosis', 'Próxima dosis'],
      rows: reportData.vaccinations.map((v) => [
        text(v.code),
        text(v.vaccine),
        date(v.applicationDate),
        `${text(v.dose)} ${text(v.doseUnit, 'mL')}`,
        date(v.nextDoseDate),
      ]),
    },
    {
      title: 'Tratamientos',
      headers: ['Animal', 'Tratamiento', 'Inicio', 'Fin previsto', 'Estado'],
      rows: reportData.treatments.map((t) => [
        text(t.code),
        text(t.name),
        date(t.startDate),
        date(t.expectedEndDate),
        translatedText(t.status),
      ]),
    },
    {
      title: 'Alimentación',
      headers: ['Plan', 'Objetivo', 'Inicio', 'Fin', 'Estado'],
      rows: reportData.feedingPlans.map((p) => [
        text(p.name),
        text(p.objective),
        date(p.startDate),
        date(p.endDate),
        translatedText(p.status),
      ]),
    },
    {
      title: 'Inventario',
      headers: ['Código', 'Producto', 'Categoría', 'Cantidad', 'Mínimo', 'Costo'],
      rows: reportData.inventory.map((i) => [
        text(i.code),
        text(i.name),
        translatedText(i.category),
        `${text(i.quantity)} ${text(i.unit, '')}`,
        text(i.minimumStock),
        money(i.unitCost),
      ]),
    },
    {
      title: 'Finanzas',
      headers: ['Fecha', 'Tipo', 'Categoría', 'Monto', 'Descripción'],
      rows: reportData.finances.map((f) => [
        date(f.transactionDate),
        translatedText(f.type),
        translatedText(f.category),
        money(f.amount, text(f.currency, 'BOB')),
        text(f.description),
      ]),
    },
  ];
  const income = reportData.finances.filter((row) => row.type === 'INCOME').reduce((sum, row) => sum + num(row.amount), 0);
  const expenses = reportData.finances.filter((row) => row.type === 'EXPENSE').reduce((sum, row) => sum + num(row.amount), 0);
  const previousIncome = data.finances.filter((row) => row.type === 'INCOME' && inPreviousRange(row.transactionDate)).reduce((sum, row) => sum + num(row.amount), 0);
  const previousExpenses = data.finances.filter((row) => row.type === 'EXPENSE' && inPreviousRange(row.transactionDate)).reduce((sum, row) => sum + num(row.amount), 0);
  const sexGroups = ['FEMALE', 'MALE'].map((key) => ({
    label: key === 'FEMALE' ? 'Hembras' : 'Machos',
    value: reportData.animals.filter((animal) => animal.sex === key).length,
  }));
  const averageWeight = reportData.weights.length ? reportData.weights.reduce((sum, row) => sum + num(row.weight), 0) / reportData.weights.length : 0;
  const reportVisuals: Array<{ module: string; title: string; kind?: 'bar' | 'donut'; data: ReportDatum[]; money?: boolean }> = [
    { module: 'Ganado', title: 'Ganado por sexo', kind: 'donut', data: sexGroups },
    { module: 'Ganado', title: 'Ganado por raza', kind: 'donut', data: groupReportRows(reportData.animals, 'breed') },
    { module: 'Zonas', title: 'Animales por zona', data: groupReportRows(reportData.animals, 'zone', 'Sin zona') },
    { module: 'Movimientos', title: 'Movimientos por motivo', kind: 'donut', data: groupReportRows(reportData.movements, 'reason') },
    { module: 'Pesajes', title: 'Pesajes por rango (kg)', data: [
      { label: 'Menos de 200', value: reportData.weights.filter((row) => num(row.weight) < 200).length },
      { label: '200 a 399', value: reportData.weights.filter((row) => num(row.weight) >= 200 && num(row.weight) < 400).length },
      { label: '400 a 599', value: reportData.weights.filter((row) => num(row.weight) >= 400 && num(row.weight) < 600).length },
      { label: '600 o más', value: reportData.weights.filter((row) => num(row.weight) >= 600).length },
    ] },
    { module: 'Vacunaciones', title: 'Vacunas más aplicadas', kind: 'donut', data: groupReportRows(reportData.vaccinations, 'vaccine') },
    { module: 'Tratamientos', title: 'Tratamientos por estado', data: groupReportRows(reportData.treatments, 'status') },
    { module: 'Tratamientos', title: 'Tratamientos más aplicados', kind: 'donut', data: groupReportRows(reportData.treatments, 'name') },
    { module: 'Alimentación', title: 'Planes por estado', data: groupReportRows(reportData.feedingPlans, 'status') },
    { module: 'Inventario', title: 'Cantidad disponible por producto', data: reportData.inventory.map((row) => ({ label: text(row.name, text(row.code)), value: num(row.quantity) })).sort((a, b) => b.value - a.value) },
    { module: 'Finanzas', title: 'Ingresos y gastos', data: [{ label: 'Ingresos', value: income }, { label: 'Gastos', value: expenses }], money: true },
  ];
  const chartsForSection = (sectionTitle: string) => {
    const moduleName = sectionTitle === 'Zonas y corrales' ? 'Zonas' : sectionTitle;
    return reportVisuals.filter((visual) => visual.module === moduleName);
  };
  const downloadExcel = async () => {
    const XLSX = await import('xlsx');
    const book = XLSX.utils.book_new();
    sections.forEach((section) => {
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.aoa_to_sheet([section.headers, ...section.rows]),
        section.title.slice(0, 31),
      );
    });
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Indicador', 'Valor'],
        ...sexGroups.map((group) => [group.label, group.value]),
        ['Ingresos', income],
        ['Gastos', expenses],
        ['Peso promedio', averageWeight],
      ]),
      'Datos de gráficos',
    );
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
      ['Módulo', 'Gráfico', 'Categoría', 'Valor'],
      ...reportVisuals.flatMap((visual) => visual.data.map((item) => [visual.module, visual.title, item.label, item.value])),
    ]), 'Distribuciones');
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
      ['Indicador', 'Periodo seleccionado', 'Periodo anterior', 'Diferencia'],
      ['Ingresos', income, previousIncome, income - previousIncome],
      ['Gastos', expenses, previousExpenses, expenses - previousExpenses],
      ['Pesajes', reportData.weights.length, data.weights.filter((row) => inPreviousRange(row.weighingDate)).length, reportData.weights.length - data.weights.filter((row) => inPreviousRange(row.weighingDate)).length],
      ['Vacunaciones', reportData.vaccinations.length, data.vaccinations.filter((row) => inPreviousRange(row.applicationDate)).length, reportData.vaccinations.length - data.vaccinations.filter((row) => inPreviousRange(row.applicationDate)).length],
    ]), 'Comparación de periodos');
    XLSX.writeFile(book, `reporte-${startDate}-${endDate}.xlsx`);
  };
  const ranch = text(data.context?.ranchName, 'Rancho');
  return (
    <>
      <Card className={styles.reportFilters}>
        <div><h2>Periodo del reporte</h2><p className={styles.muted}>Los registros y comparaciones usan este intervalo.</p></div>
        <label>Fecha inicial<input type="date" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} /></label>
        <label>Fecha final<input type="date" value={endDate} min={startDate} max={todayLocal()} onChange={(event) => setEndDate(event.target.value)} /></label>
      </Card>
      <div className={styles.reportCharts}>
        {reportVisuals.map((visual) => <ReportVisual key={visual.title} title={visual.title} data={visual.data} kind={visual.kind} valueLabel={visual.money ? (value) => money(value) : undefined} />)}
        <Card>
          <h2>Comparación con el periodo anterior</h2>
          <div className={styles.comparisonGrid}>
            <span>Ingresos<strong>{money(income - previousIncome)}</strong></span>
            <span>Gastos<strong>{money(expenses - previousExpenses)}</strong></span>
            <span>Pesajes<strong>{reportData.weights.length - data.weights.filter((row) => inPreviousRange(row.weighingDate)).length}</strong></span>
            <span>Vacunaciones<strong>{reportData.vaccinations.length - data.vaccinations.filter((row) => inPreviousRange(row.applicationDate)).length}</strong></span>
          </div>
          <p className={styles.muted}>Los valores muestran la diferencia respecto de un intervalo anterior de la misma duración.</p>
        </Card>
      </div>
      <div className={styles.reportHeader}>
        <p>Reporte del {date(`${startDate}T12:00:00`)} al {date(`${endDate}T12:00:00`)}.</p>
        <div className={styles.reportActions}>
          <button onClick={() => printReport('Reporte general del rancho', ranch, sections, reportVisuals)}>
            <FileDown size={18} />
            Vista previa
          </button>
          <button
            className={styles.primary}
            onClick={() => void downloadReport('Reporte general del rancho', ranch, sections, reportVisuals)}
          >
            <Download size={18} />
            Descargar PDF
          </button>
          <button onClick={() => void downloadExcel()}><Download size={18} />Descargar Excel</button>
        </div>
      </div>
      <div className={styles.reportGrid}>
        {sections.map((section) => (
          <Card key={section.title}>
            <ClipboardList />
            <h2>{section.title}</h2>
            <p>{section.rows.length} registro(s) disponibles</p>
            <div className={styles.reportActions}>
              <button onClick={() => printReport(`Reporte de ${section.title}`, ranch, [section], chartsForSection(section.title))}>
                <FileDown size={17} />
                Vista previa
              </button>
              <button
                onClick={() => void downloadReport(`Reporte de ${section.title}`, ranch, [section], chartsForSection(section.title))}
              >
                <Download size={17} />
                Descargar PDF
              </button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
function Campo({ data, canWrite, onChanged, notify }: ModuleActionProps) {
  const [description, setDescription] = useState(''),
    [imageData, setImageData] = useState<string>(),
    [saving, setSaving] = useState(false);
  const pickImage = (file?: File) => {
    if (!file) {
      setImageData(undefined);
      return;
    }
    if (file.size > 3_000_000) {
      notify({ kind: 'error', message: 'La imagen no puede superar 3 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImageData(String(reader.result));
    reader.readAsDataURL(file);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await ownerDashboardApi.createRoleRecord('field-reports', {
        ranchId: num(data.context?.ranchId),
        description,
        imageData,
      });
      notify({ kind: 'success', message: result.message });
      setDescription('');
      setImageData(undefined);
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className={styles.twoColumns}>
      {canWrite && (
        <Card>
          <h2>Nuevo reporte</h2>
          <form className={styles.fieldReportForm} onSubmit={submit}>
            <label>
              Descripción
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                required
                minLength={3}
                placeholder="Ej.: Las vacas 1 y 2 están en la zona norte y se encuentran en buen estado."
              />
            </label>
            <label>
              Fotografía
              <input
                type="file"
                accept="image/*"
                onChange={(e) => pickImage(e.target.files?.[0])}
              />
            </label>
            {imageData && <img className={styles.reportImage} src={imageData} alt="Vista previa" />}
            <button className={styles.primary} disabled={saving}>
              {saving ? <LoaderCircle className={styles.spin} /> : <Send />}Enviar reporte
            </button>
          </form>
        </Card>
      )}
      <Card>
        <h2>Historial del rancho</h2>
        {data.fieldReports.length ? (
          data.fieldReports.map((report) => (
            <article className={styles.reportItem} key={text(report.id)}>
              {Boolean(report.imageData) && (
                <img
                  className={styles.reportImage}
                  src={text(report.imageData)}
                  alt="Evidencia del reporte"
                />
              )}
              <strong>{text(report.author)}</strong>
              <span>{date(report.createdAt)}</span>
              <p>{text(report.description)}</p>
              {canWrite && num(report.createdBy) === persistentSession.user()?.id && (
                <RoleAction
                  inline
                  title="Editar reporte"
                  path={`records/fieldReports/${text(report.id)}`}
                  method="put"
                  ranchId={num(data.context?.ranchId)}
                  notify={notify}
                  onChanged={onChanged}
                  fields={[
                    {
                      name: 'description',
                      label: 'Descripción',
                      required: true,
                      value: text(report.description),
                    },
                  ]}
                />
              )}
            </article>
          ))
        ) : (
          <Empty label="Todavía no hay reportes de campo." />
        )}
      </Card>
    </div>
  );
}
function Notificaciones({ data, onRead }: { data: OwnerData; onRead: () => void }) {
  return (
    <>
      <div className={styles.actions}>
        <button onClick={onRead}>
          <CheckCircle2 size={17} />
          Marcar todas como leídas
        </button>
      </div>
      {data.notifications.length ? (
        data.notifications.map((n) => (
          <Card className={n.isRead ? styles.read : ''} key={text(n.id)}>
            <div className={styles.notification}>
              <Bell />
              <div>
                <strong>{text(n.title)}</strong>
                <span>{text(n.body)}</span>
              </div>
              {!n.isRead && <Status>Nueva</Status>}
            </div>
          </Card>
        ))
      ) : (
        <Card>
          <Empty label="No tienes notificaciones." />
        </Card>
      )}
    </>
  );
}
function Colaboradores({
  data,
  canInvite,
  onChanged,
  notify,
}: {
  data: OwnerData;
  canInvite: boolean;
  onChanged: () => void;
  notify: (toast: { kind: 'success' | 'error'; message: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<null | {
    id: number;
    name: string;
    pending: boolean;
    stage: 1 | 2;
  }>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setSaving(true);
    try {
      const result = await ownerDashboardApi.inviteCollaborator({
        email: String(values.get('email')),
        role: String(values.get('role')),
      });
      notify({ kind: 'success', message: result.message });
      form.reset();
      setOpen(false);
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  }

  async function removeMember() {
    if (!memberToRemove) return;
    setSaving(true);
    try {
      const result = await ownerDashboardApi.removeCollaborator(memberToRemove.id);
      notify({ kind: 'success', message: result.message });
      setMemberToRemove(null);
      onChanged();
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {canInvite && (
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => setOpen(true)}>
            <UserPlus size={17} />
            Invitar colaborador
          </button>
        </div>
      )}
      <Card className={styles.tableCard}>
        <Table
          headers={[
            'USUARIO',
            'CORREO',
            'ROL',
            'ESTADO',
            'ÚLTIMA ACTUALIZACIÓN',
            ...(canInvite ? ['ACCIÓN'] : []),
          ]}
          rows={data.collaborators.map((c) => {
            const collaboratorName = text(c.name);
            const collaboratorPhoto =
              typeof c.profileImageData === 'string' ? c.profileImageData.trim() : '';
            const collaboratorInitials = collaboratorName
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part.charAt(0))
              .join('')
              .toUpperCase();
            const row: ReactNode[] = [
              <span className={styles.memberIdentity}>
                <span className={styles.memberAvatar} aria-hidden="true">
                  {collaboratorInitials || '?'}
                  {collaboratorPhoto && (
                    <img
                      src={collaboratorPhoto}
                      alt=""
                      onError={(event) => {
                        event.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                </span>
                <span className={styles.memberName}>{collaboratorName}</span>
              </span>,
              text(c.email),
              text(c.role),
              <Status>{text(c.status)}</Status>,
              date(c.lastAccess),
            ];
            if (canInvite)
              row.push(
                text(c.role) === 'Propietario' ? (
                  '—'
                ) : (
                  <button
                    className={styles.removeMemberButton}
                    type="button"
                    onClick={() =>
                      setMemberToRemove({
                        id: num(c.id),
                        name: text(c.name),
                        pending: text(c.status) === 'INVITED',
                        stage: 1,
                      })
                    }
                  >
                    <UserMinus size={17} />
                    {text(c.status) === 'INVITED' ? 'Cancelar invitación' : 'Expulsar'}
                  </button>
                ),
              );
            return row;
          })}
        />
      </Card>
      {memberToRemove && (
        <div
          className={styles.modalBackdrop}
          onMouseDown={() => !saving && setMemberToRemove(null)}
        >
          <section
            className={`${styles.modal} ${styles.confirmModal}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-member-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <h2 id="remove-member-title">
                {memberToRemove.stage === 1
                  ? memberToRemove.pending
                    ? 'Cancelar invitación'
                    : 'Expulsar miembro'
                  : 'Confirmación final'}
              </h2>
              <button aria-label="Cerrar" onClick={() => setMemberToRemove(null)} disabled={saving}>
                <X />
              </button>
            </header>
            <div className={styles.confirmCopy}>
              <strong>
                {memberToRemove.stage === 1
                  ? memberToRemove.pending
                    ? `¿Deseas cancelar la invitación de ${memberToRemove.name}?`
                    : `¿Deseas expulsar a ${memberToRemove.name} del rancho?`
                  : memberToRemove.pending
                    ? `¿Confirmas definitivamente la cancelación de la invitación de ${memberToRemove.name}?`
                    : `¿Confirmas definitivamente la expulsión de ${memberToRemove.name}?`}
              </strong>
              <p>
                {memberToRemove.pending
                  ? 'La invitación quedará anulada y el espacio volverá a estar disponible.'
                  : 'Se revocarán sus accesos y el espacio ocupado volverá a estar disponible para una nueva invitación.'}
              </p>
            </div>
            <footer>
              <button type="button" onClick={() => setMemberToRemove(null)} disabled={saving}>
                Cancelar
              </button>
              {memberToRemove.stage === 1 ? (
                <button
                  className={styles.dangerButton}
                  type="button"
                  onClick={() => setMemberToRemove({ ...memberToRemove, stage: 2 })}
                >
                  Continuar
                </button>
              ) : (
                <button
                  className={styles.dangerButton}
                  type="button"
                  onClick={removeMember}
                  disabled={saving}
                >
                  {saving ? <LoaderCircle className={styles.spin} /> : <UserMinus size={17} />}
                  {memberToRemove.pending ? 'Sí, cancelar invitación' : 'Sí, expulsar'}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
      {open && (
        <div className={styles.modalBackdrop} onMouseDown={() => !saving && setOpen(false)}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <h2 id="invite-title">Invitar colaborador</h2>
                <span className={styles.muted}>Enviaremos el acceso al correo indicado.</span>
              </div>
              <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            <form onSubmit={submit}>
              <div className={styles.formGrid}>
                <label>
                  Correo electrónico
                  <input name="email" type="email" autoComplete="email" required />
                </label>
                <label>
                  Rol en el sistema
                  <select name="role" required defaultValue="FIELD_COLLABORATOR">
                    <option value="CO_OWNER">Co-Propietario</option>
                    <option value="VETERINARIAN">Veterinario</option>
                    <option value="FIELD_COLLABORATOR">Colaborador de campo</option>
                    <option value="PARTNER">Socio</option>
                  </select>
                </label>
              </div>
              <p className={styles.muted}>
                Si la persona ya tiene una cuenta, conservará el mismo rol en todos los ranchos.
              </p>
              <footer>
                <button type="button" disabled={saving} onClick={() => setOpen(false)}>
                  Cancelar
                </button>
                <button className={styles.primary} disabled={saving}>
                  {saving ? <LoaderCircle className={styles.spin} size={17} /> : <Send size={17} />}
                  {saving ? 'Enviando…' : 'Enviar invitación'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
function Ranchos({ data, onChanged, notify }: Omit<ModuleActionProps, 'canWrite'>) {
  const limits = (
    typeof data.subscription?.limits === 'string'
      ? JSON.parse(data.subscription.limits)
      : (data.subscription?.limits ?? {})
  ) as Record<string, number>;
  const limit = Number(limits.RANCHES ?? 0);
  const atLimit = limit === 0 || (limit > 0 && data.ranches.length >= limit);
  return (
    <>
      <div className={styles.moduleToolbar}>
        <div>
          <strong>
            {data.ranches.length} de {limit < 0 ? 'ranchos ilimitados' : `${limit} ranchos`}
          </strong>
          <span className={styles.muted}>
            {atLimit
              ? 'Alcanzaste el límite de tu plan. Puedes ampliarlo desde Mi suscripción.'
              : 'Puedes registrar otro rancho con tu plan actual.'}
          </span>
        </div>
        <RoleAction
          inline
          title="Registrar rancho"
          path="ranches"
          ranchId={num(data.context?.ranchId)}
          notify={notify}
          onChanged={onChanged}
          disabled={atLimit}
          fields={ranchFields(accountCountry(data))}
        />
      </div>
      <div className={styles.zoneGrid}>
        {data.ranches.map((ranch) => (
          <Card key={text(ranch.ranchId)}>
            <Warehouse className={styles.metricIcon} />
            <h2>{text(ranch.ranchName)}</h2>
            <p>
              {[text(ranch.city, ''), text(ranch.department, ''), text(ranch.country, '')]
                .filter(Boolean)
                .join(', ')}
            </p>
            <span className={styles.muted}>
              {text(ranch.productionType, 'Producción no especificada')}
              {ranch.surface ? ` · ${text(ranch.surface)} ha` : ''}
            </span>
            <RoleAction
              inline
              title="Editar rancho"
              path={`records/ranches/${text(ranch.ranchId)}`}
              method="put"
              ranchId={num(ranch.ranchId)}
              notify={notify}
              onChanged={onChanged}
              fields={ranchFields(accountCountry(data), ranch)}
            />
          </Card>
        ))}
      </div>
    </>
  );
}
/** Método de pago, avisos de cobro y acceso al portal de facturación de Stripe. */
function BillingPanel() {
  const navigate = useNavigate();
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    billingApi
      .status()
      .then(setBilling)
      .catch(() => setBilling(null));
  }, []);
  if (!billing?.enabled) return null;
  const openPortal = async () => {
    setOpening(true);
    setError('');
    try {
      window.location.assign((await billingApi.portal()).url);
    } catch (caught) {
      setError(getFormError(caught));
      setOpening(false);
    }
  };
  const warning =
    billing.status === 'past_due'
      ? {
          title: 'No pudimos cobrar tu suscripción',
          body: 'Actualiza tu tarjeta para evitar la suspensión del servicio.',
        }
      : billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod
        ? {
            title: 'Estás usando la prueba gratuita',
            body: `Tu prueba termina el ${date(billing.endDate)}. Desde ese día deberás pagar tu plan para seguir usando GanadoIA; si no pagas en los 30 días siguientes, se eliminarán los datos de tu cuenta.`,
          }
        : billing.cancelAtPeriodEnd
          ? {
              title: 'Tu suscripción no se renovará',
              body: `Seguirás teniendo acceso hasta el ${date(billing.endDate)}.`,
            }
          : null;
  return (
    <Card>
      <h2>Método de pago</h2>
      {warning && (
        <div className={styles.alert}>
          <AlertTriangle size={17} />
          <div>
            <strong>{warning.title}</strong>
            <span>{warning.body}</span>
          </div>
        </div>
      )}
      {error && <p className={styles.muted}>{error}</p>}
      <p className={styles.muted}>
        {billing.card
          ? `Tarjeta ${billing.card.brand.toUpperCase()} terminada en ${billing.card.last4}. Los cobros se realizan en USD.`
          : billing.hasPaymentMethod
            ? 'Método de pago registrado. Los cobros se realizan en USD.'
            : 'Aún no registraste un método de pago.'}
      </p>
      <div className={styles.actions}>
        {billing.localStatus === 'TRIAL' && !billing.hasPaymentMethod && (
          <button className={styles.primary} onClick={() => navigate('/planes')}>
            <CreditCard size={17} /> Pagar mi plan ahora
          </button>
        )}
        {billing.hasCustomer && (
          <button onClick={openPortal} disabled={opening}>
            {opening ? 'Abriendo…' : 'Administrar pagos y facturas'}
          </button>
        )}
      </div>
    </Card>
  );
}

function Suscripcion({ data, plans }: { data: OwnerData; plans: Array<Record<string, unknown>> }) {
  const s = data.subscription;
  const navigate = useNavigate();
  const currentLimits = (
    typeof s?.limits === 'string' ? JSON.parse(s.limits) : (s?.limits ?? {})
  ) as Record<string, number>;
  const collaboratorsUsed = Math.max(
    0,
    data.collaborators.filter((c) => text(c.role) !== 'Propietario').length,
  );
  const usages = [
    ['Animales', data.animals.length, currentLimits.ANIMALS],
    ['Colaboradores', collaboratorsUsed, currentLimits.MEMBERS],
    ['Ranchos', data.ranches.length, currentLimits.RANCHES],
  ] as Array<[string, number, number]>;
  const currentTheme = planTheme(
    s?.cardColor as string | null,
    s?.cardMetallic == null ? null : Boolean(s.cardMetallic),
    text(s?.planCode),
  );
  const choosePlan = (plan: Record<string, unknown>) => {
    sessionStorage.setItem(
      'changePlan',
      JSON.stringify({ ...plan, ranchId: num(data.context?.ranchId) }),
    );
    navigate('/cambiar-plan');
  };
  return (
    <>
      {s ? (
        <div
          className={styles.currentPlanSummary}
          data-themed
          data-metal={currentTheme.metallic || undefined}
          style={planThemeStyle(currentTheme)}
        >
          <Metrics>
            <Metric label="PLAN ACTUAL" value={text(s.plan)} Icon={CreditCard} />
            <Metric
              label="ESTADO"
              value={text(s.status) === 'TRIAL' ? 'Prueba gratuita' : translatedText(s.status)}
              Icon={CheckCircle2}
            />
            <Metric
              label={text(s.status) === 'TRIAL' ? 'FIN DE LA PRUEBA' : 'FECHA FINAL'}
              value={date(s.endDate)}
              Icon={CalendarDays}
            />
          </Metrics>
        </div>
      ) : (
        <Card>
          <Empty label="No existe una suscripción activa para la organización." />
        </Card>
      )}
      <BillingPanel />
      {s && (
        <Card>
          <h2>Uso de límites del plan</h2>
          <div className={styles.subscriptionUsage}>
            {usages.map(([label, used, limit]) => (
              <div className={styles.progressRow} key={label}>
                <div>
                  <span>{label}</span>
                  <strong>
                    {used} / {limit < 0 ? 'Sin límite' : limit}
                  </strong>
                </div>
                <div className={styles.track} data-level={meterLevel(used, limit)}>
                  <i
                    style={{
                      width: `${limit < 0 ? Math.min(100, used ? 20 : 0) : limit ? Math.min(100, (used / limit) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <h2>Planes disponibles</h2>
      <div className={styles.planCards}>
        {plans.map((p, index) => {
          const isCurrent =
            text(s?.planCode) === text(p.code).toUpperCase() && text(s?.status) !== 'TRIAL';
          return (
            <PlanCard
              key={text(p.id)}
              index={index}
              code={text(p.code)}
              name={text(p.name)}
              description={text(p.description, '')}
              color={p.cardColor as string | null}
              metallic={p.cardMetallic == null ? null : Boolean(p.cardMetallic)}
              badge={isCurrent ? 'Plan actual' : p.popular ? 'Más popular' : undefined}
              price={usdPrice(p.priceUsd)}
              priceNote={`USD por mes · ≈ ${money(p.price, text(p.currency))} referencial en ${text(p.country)}`}
              features={describeLimits(p.limits)}
            >
              <button disabled={isCurrent} onClick={() => choosePlan(p)}>
                {isCurrent ? 'Plan actual' : `Adquirir ${text(p.name)}`}
              </button>
            </PlanCard>
          );
        })}
      </div>
    </>
  );
}
const roleLabels: Record<AuthUser['role'], string> = {
  PLATFORM_ADMIN: 'Administrador de plataforma',
  SUPPORT: 'Soporte',
  RANCH_OWNER: 'Propietario',
  CO_OWNER: 'Co-Propietario',
  VETERINARIAN: 'Veterinario',
  FIELD_COLLABORATOR: 'Colaborador de campo',
  PARTNER: 'Socio',
};
const sectionsByRole: Record<AuthUser['role'], OwnerSection[]> = {
  PLATFORM_ADMIN: ownerNavigation.map((item) => item.id),
  SUPPORT: [],
  RANCH_OWNER: ownerNavigation.filter((item) => item.id !== 'campo').map((item) => item.id),
  CO_OWNER: ownerNavigation
    .filter((item) => !['ranchos', 'campo'].includes(item.id))
    .map((item) => item.id),
  VETERINARIAN: [
    'dashboard',
    'pesajes',
    'veterinaria',
    'chat',
    'mensajes',
    'notificaciones',
    'soporte',
    'perfil',
  ],
  FIELD_COLLABORATOR: [
    'dashboard',
    'ganado',
    'movimientos',
    'alimentacion',
    'inventario',
    'campo',
    'chat',
    'mensajes',
    'notificaciones',
    'soporte',
    'perfil',
  ],
  PARTNER: [
    'dashboard',
    'finanzas',
    'reportes',
    'chat',
    'mensajes',
    'notificaciones',
    'soporte',
    'perfil',
  ],
};
export function OwnerDashboardPage() {
  const { section = 'dashboard' } = useParams(),
    navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(() => persistentSession.user());
  const mobileNav = useMobileNav();
  const allowedSections = user ? sectionsByRole[user.role] : [];
  const active = (
    allowedSections.includes(section as OwnerSection) ? section : 'dashboard'
  ) as OwnerSection;
  const [data, setData] = useState<OwnerData>(empty),
    [selectedRanch, setSelectedRanch] = useState<number | undefined>(
      () =>
        (user
          ? num(persistentSession.ranch<{ ranchId?: number }>(user.id)?.ranchId)
          : 0) || undefined,
    ),
    [plans, setPlans] = useState<Array<Record<string, unknown>>>([]),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const load = (ranchId = selectedRanch) => {
    setLoading(true);
    ownerDashboardApi
      .data(ranchId)
      .then(
        async (d) =>
          [d, await ownerDashboardApi.plans(text(d.context?.country, 'Bolivia'))] as const,
      )
      .then(([d, p]) => {
        setData(d);
        setPlans(p);
        const resolvedRanchId = num(d.context?.ranchId);
        if (resolvedRanchId && user) {
          setSelectedRanch(resolvedRanchId);
          persistentSession.saveRanch(user.id, { ranchId: resolvedRanchId });
        }
      })
      .catch(() =>
        setToast({ kind: 'error', message: 'No se pudieron recuperar los datos de la base.' }),
      )
      .finally(() => setLoading(false));
  };
  // La carga inicial conserva el rancho persistido; los cambios posteriores llaman load explícitamente.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);
  useEffect(() => {
    const refreshNotifications = () => {
      void ownerDashboardApi
        .notifications()
        .then((notifications) => setData((current) => ({ ...current, notifications })))
        .catch(() => undefined);
    };
    const timer = window.setInterval(refreshNotifications, 10_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  const selectRanch = (ranchId: number) => {
    setSelectedRanch(ranchId);
    if (user) persistentSession.saveRanch(user.id, { ranchId });
    load(ranchId);
    if (user?.role === 'VETERINARIAN') navigate('/propietario/veterinaria');
    else if (user?.role === 'PARTNER') navigate('/propietario/finanzas');
    else if (user?.role === 'FIELD_COLLABORATOR') navigate('/propietario/ganado');
  };
  if (!persistentSession.token() || !user) return <Navigate to="/login" replace />;
  if (user.subscriptionLocked) return <Navigate to="/suscripcion-vencida" replace />;
  const markRead = () =>
    ownerDashboardApi
      .markNotificationsRead()
      .then((r) => {
        setToast({ kind: 'success', message: r.message });
        load();
      })
      .catch(() =>
        setToast({ kind: 'error', message: 'No se pudieron actualizar las notificaciones.' }),
      );
  const respondInvitation = (invitationId: number, accept: boolean) =>
    ownerDashboardApi
      .respondInvitation(invitationId, accept)
      .then((result) => {
        setToast({ kind: 'success', message: result.message });
        load();
      })
      .catch((error) => setToast({ kind: 'error', message: getFormError(error) }));
  const views: Record<OwnerSection, ReactNode> = {
    dashboard: (
      <Dashboard
        data={data}
        role={user.role}
        onSelect={selectRanch}
        onInvitationRespond={respondInvitation}
      />
    ),
    ganado: (
      <Ganado
        data={data}
        canWrite={['RANCH_OWNER', 'CO_OWNER', 'FIELD_COLLABORATOR'].includes(user.role)}
        canManage={['RANCH_OWNER', 'CO_OWNER'].includes(user.role)}
        onChanged={load}
        notify={setToast}
      />
    ),
    movimientos: <Movimientos data={data} canWrite={user.role === 'FIELD_COLLABORATOR'} onChanged={load} notify={setToast} />,
    zonas: <Zonas data={data} onChanged={load} notify={setToast} />,
    pesajes: (
      <Pesajes
        data={data}
        canWrite={user.role === 'VETERINARIAN'}
        onChanged={load}
        notify={setToast}
      />
    ),
    veterinaria: (
      <Veterinaria
        data={data}
        canWrite={user.role === 'VETERINARIAN'}
        onChanged={load}
        notify={setToast}
      />
    ),
    alimentacion: (
      <Alimentacion
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    inventario: (
      <Inventario
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    finanzas: (
      <Finanzas
        data={data}
        canWrite={['RANCH_OWNER', 'CO_OWNER'].includes(user.role)}
        onChanged={load}
        notify={setToast}
      />
    ),
    reportes: <Reportes data={data} />,
    chat: <ChatAssistant ranchId={num(data.context?.ranchId) || selectedRanch} notify={setToast} />,
    mensajes: <RanchChat ranchId={num(data.context?.ranchId) || selectedRanch} notify={setToast} />,
    notificaciones: <Notificaciones data={data} onRead={markRead} />,
    colaboradores: (
      <Colaboradores
        data={data}
        canInvite={user.role === 'RANCH_OWNER'}
        onChanged={load}
        notify={setToast}
      />
    ),
    campo: (
      <Campo
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    suscripcion: <Suscripcion data={data} plans={plans} />,
    ranchos: <Ranchos data={data} onChanged={load} notify={setToast} />,
    perfil: <ProfileSettings user={user} notify={setToast} onUpdated={setUser} />,
    soporte: (
      <SupportCenter ranchId={num(data.context?.ranchId) || selectedRanch} notify={setToast} />
    ),
  };
  const ranch = text(data.context?.ranchName, 'Mi Rancho');
  const usesOwnerSelector = ['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER'].includes(
    user.role,
  );
  const owners = data.ranches.reduce<Array<{ id: string; name: string }>>((result, item) => {
    const id = text(item.ownerUserId, '');
    if (id && !result.some((owner) => owner.id === id))
      result.push({ id, name: text(item.ownerName, text(item.organizationName)) });
    return result;
  }, []);
  const activeOwnerId = text(data.context?.ownerUserId, owners[0]?.id ?? '');
  const visibleRanches = usesOwnerSelector
    ? data.ranches.filter((item) => text(item.ownerUserId, '') === activeOwnerId)
    : data.ranches;
  return (
    <div className={styles.shell}>
      {toast && <FeedbackToast notice={toast} onClose={() => setToast(null)} />}
      {mobileNav.open && (
        <div className={styles.navBackdrop} onClick={mobileNav.close} aria-hidden="true" />
      )}
      <aside className={styles.sidebar} id="app-sidebar" data-open={mobileNav.open || undefined}>
        <div className={styles.brand}>
          <img src={logoMark} alt="" width={36} height={36} />
          GanadoIA
        </div>
        <div className={styles.ranchSelectors}>
          {usesOwnerSelector && (
            <label>
              Propietario
              <select
                value={activeOwnerId}
                disabled={!owners.length}
                onChange={(event) => {
                  const firstRanch = data.ranches.find(
                    (item) => text(item.ownerUserId, '') === event.target.value,
                  );
                  if (firstRanch) selectRanch(num(firstRanch.ranchId));
                }}
              >
                {owners.map((owner) => (
                  <option value={owner.id} key={owner.id}>
                    {owner.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Rancho activo
            <select
              value={text(data.context?.ranchId, '')}
              disabled={!visibleRanches.length}
              onChange={(event) => selectRanch(Number(event.target.value))}
            >
              {visibleRanches.map((item) => (
                <option value={text(item.ranchId)} key={text(item.ranchId)}>
                  {text(item.ranchName)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <nav>
          {[
            ...new Set(
              ownerNavigation
                .filter((n) => allowedSections.includes(n.id) && n.id !== 'notificaciones')
                .map((n) => n.group),
            ),
          ].map((g) => (
            <div key={g}>
              <small>{g}</small>
              {ownerNavigation
                .filter(
                  (n) =>
                    n.group === g && allowedSections.includes(n.id) && n.id !== 'notificaciones',
                )
                .map((n) => {
                  const Icon = icons[n.id];
                  return (
                    <button
                      className={active === n.id ? styles.active : ''}
                      onClick={() => navigate(`/propietario/${n.id}`)}
                      key={n.id}
                    >
                      <Icon size={19} />
                      {n.id === 'movimientos' && user.role === 'FIELD_COLLABORATOR' ? 'Movimiento de vacas' : n.label}
                      {n.id === 'notificaciones' &&
                        data.notifications.filter((x) => !x.isRead).length > 0 && (
                          <i>{data.notifications.filter((x) => !x.isRead).length}</i>
                        )}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>
        <div className={styles.profile}>
          <b>
            {user.profileImageData ? (
              <img src={user.profileImageData} alt="Foto de perfil" />
            ) : (
              user.firstName[0]
            )}
          </b>
          <div>
            <strong>
              {user.firstName} {user.lastName}
            </strong>
            <span>{roleLabels[user.role]}</span>
          </div>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.menuButton}
            aria-label={mobileNav.open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileNav.open}
            aria-controls="app-sidebar"
            onClick={mobileNav.toggle}
          >
            {mobileNav.open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <strong>{ranch}</strong>
          <div>
            <ThemeToggle />
            {allowedSections.includes('notificaciones') && (
              <button
                className={styles.notificationButton}
                aria-label="Abrir notificaciones"
                onClick={() => navigate('/propietario/notificaciones')}
              >
                <Bell size={19} />
                {data.notifications.some((item) => !item.isRead) && (
                  <i>{data.notifications.filter((item) => !item.isRead).length}</i>
                )}
              </button>
            )}
            <span className={styles.connected}>
              <CheckCircle2 size={16} />
              Conectado
            </span>
            <button
              onClick={() => {
                authApi.logout();
                navigate('/');
              }}
            >
              <LogOut size={16} />
              Salir
            </button>
          </div>
        </header>
        <main className={styles.main}>
          <div className={styles.heading}>
            <div>
              <h1>{titles[active][0]}</h1>
              <p>{titles[active][1]}</p>
            </div>
          </div>
          {loading ? (
            <PageSkeleton label="Cargando datos del rancho…" />
          ) : (
            <div key={active} className={styles.view}>
              {views[active]}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
