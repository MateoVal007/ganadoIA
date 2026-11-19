import { useEffect, useState, type FocusEvent, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import { suggestEmail } from '../../utils/register-validation';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import type { AuthUser } from '../../models/auth.model';
import { persistentSession } from '../../models/session.model';
import {
  cattleBreeds,
  collaboratorRoles,
  productionTypes,
  zoneTypes,
  type AnimalEntry,
  type CollaboratorEntry,
  type OnboardingDraft,
  type ZoneEntry,
} from '../../models/onboarding.model';
import { ranchLocations } from '../../models/ranch-locations.model';
import {
  hasErrors,
  sanitizeDecimal,
  sanitizeInteger,
  sanitizeBusinessName,
  sanitizeFreeText,
  sanitizeIdentifier,
  oldestBirthDate,
  sanitizeTaxId,
  taxIdLabel,
  taxIdPlaceholder,
  validateAnimal,
  validateCollaborator,
  validateOrganization,
  validateZone,
  type FieldErrors,
} from '../../utils/onboarding-validation';
import { setInputValue, spaceCleanup } from '../../utils/text-input';
import { getFormError } from '../auth/form-error';
import styles from './Onboarding.module.css';

const emptyDraft = (country: string): OnboardingDraft => ({
  organizationName: '',
  taxId: '',
  ranchName: '',
  country,
  department: '',
  city: '',
  surface: '',
  productionType: 'Engorde',
  zones: [],
  animals: [],
  collaborators: [],
});

function DashboardRedirect() {
  useEffect(() => window.location.replace('/propietario/dashboard'), []);
  return null;
}

function restoreDraft(country: string): OnboardingDraft {
  try {
    const saved = JSON.parse(sessionStorage.getItem('onboardingDraft') ?? '{}') as Omit<
      Partial<OnboardingDraft>,
      'zones' | 'animals'
    > & {
      zones?: Array<Partial<ZoneEntry> & { zoneName?: string; corralName?: string }>;
      animals?: Array<Partial<AnimalEntry> & { tag?: string }>;
    };
    const zones = Array.isArray(saved.zones)
      ? saved.zones.flatMap((zone) => {
          if (zone.name && zone.zoneType) return [zone as ZoneEntry];
          return [
            ...(zone.zoneName
              ? [{ id: crypto.randomUUID(), name: zone.zoneName, zoneType: 'OTHER' }]
              : []),
            ...(zone.corralName
              ? [{ id: crypto.randomUUID(), name: zone.corralName, zoneType: 'CORRAL' }]
              : []),
          ];
        })
      : [];
    const animals = Array.isArray(saved.animals)
      ? saved.animals.flatMap((animal) => {
          if (animal.code && animal.earTag) return [animal as AnimalEntry];
          return animal.tag && animal.breed && animal.sex
            ? [
                {
                  id: animal.id ?? crypto.randomUUID(),
                  code: animal.tag,
                  earTag: animal.tag,
                  breed: animal.breed,
                  sex: animal.sex,
                },
              ]
            : [];
        })
      : [];
    return {
      ...emptyDraft(country),
      ...saved,
      country,
      department: saved.department ?? saved.city ?? '',
      city: saved.department ? (saved.city ?? '') : '',
      zones,
      animals,
      collaborators: Array.isArray(saved.collaborators) ? saved.collaborators : [],
    };
  } catch {
    return emptyDraft(country);
  }
}

export function OnboardingPage() {
  const user = persistentSession.user() as AuthUser | null;
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(() => restoreDraft(user?.country ?? 'Bolivia'));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [collaboratorEmail, setCollaboratorEmail] = useState('');
  const [collaboratorRole, setCollaboratorRole] = useState('FIELD_COLLABORATOR');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [memberLimit, setMemberLimit] = useState<number | null>(null);
  // El plan elegido limita cuántos colaboradores puede tener la organización; el servidor también
  // lo exige, pero así se avisa antes de llegar al final.
  useEffect(() => {
    const planCode = (sessionStorage.getItem('selectedPlan') ?? 'basic').toUpperCase();
    ownerDashboardApi
      .plans(draft.country)
      .then((plans) => {
        const plan = plans.find((item) => String(item.code).toUpperCase() === planCode);
        const raw = plan?.limits;
        const limits = (typeof raw === 'string' ? JSON.parse(raw) : (raw ?? {})) as Record<
          string,
          unknown
        >;
        if ('MEMBERS' in limits) setMemberLimit(Number(limits.MEMBERS));
      })
      .catch(() => setMemberLimit(null));
  }, [draft.country]);

  if (!user || !persistentSession.token()) return <Navigate to="/login" replace />;
  if (user.onboardingCompleted) return <DashboardRedirect />;

  const updateDraft = (next: OnboardingDraft) => {
    setDraft(next);
    sessionStorage.setItem('onboardingDraft', JSON.stringify(next));
  };

  const goToStep = (next: number) => {
    setFieldErrors({});
    setError('');
    setStep(next);
  };
  // Muestra los errores del formulario y lleva el cursor al primer campo con problemas.
  const rejectForm = (form: HTMLFormElement, errors: FieldErrors) => {
    setFieldErrors(errors);
    const first = Object.keys(errors).find((name) => errors[name]);
    form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };
  // Al corregir un campo su error desaparece, sin esperar a enviar de nuevo.
  const clearFieldError = (event: FormEvent<HTMLFormElement>) => {
    const name = (event.target as HTMLInputElement).name;
    if (name && fieldErrors[name]) setFieldErrors((current) => ({ ...current, [name]: '' }));
  };
  // Al salir de un campo ya escrito se revisa en el momento, sin esperar a enviar el formulario.
  const checkOnBlur =
    (validate: (data: FormData) => FieldErrors) => (event: FocusEvent<HTMLFormElement>) => {
      // El blur llega desde el campo que se dejó, no desde el formulario.
      const field = event.target as unknown as HTMLInputElement;
      if (field.validity?.badInput) {
        setFieldErrors((current) => ({
          ...current,
          [field.name]: 'La fecha está incompleta: complétala o bórrala.',
        }));
        return;
      }
      if (!field.name || !field.value.trim()) return;
      const message = validate(new FormData(event.currentTarget))[field.name] ?? '';
      setFieldErrors((current) => ({ ...current, [field.name]: message }));
    };
  const keepValid = (event: FormEvent<HTMLInputElement>, clean: string) =>
    setInputValue(event.currentTarget, clean);
  const invalid = (name: string) => ({
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name] ? `${name}-error` : undefined,
  });
  const fieldError = (name: string) =>
    fieldErrors[name] ? (
      <span id={`${name}-error`} className={styles.fieldError} role="alert">
        {fieldErrors[name]}
      </span>
    ) : null;

  const saveOrganization = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const errors = validateOrganization(data);
    if (hasErrors(errors)) return rejectForm(event.currentTarget, errors);
    updateDraft({
      ...draft,
      organizationName: String(data.get('organizationName')).trim().replace(/\s+/g, ' '),
      taxId: String(data.get('taxId')).trim().toUpperCase(),
      ranchName: String(data.get('ranchName')).trim().replace(/\s+/g, ' '),
      country: String(data.get('country')),
      department: String(data.get('department')),
      city: String(data.get('city')),
      surface: String(data.get('surface')).trim().replace(/\.$/, ''),
      productionType: String(data.get('productionType')),
    });
    goToStep(2);
  };

  const addZone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const errors = validateZone(
      form,
      draft.zones.map((zone) => zone.name),
    );
    if (hasErrors(errors)) return rejectForm(event.currentTarget, errors);
    const entry: ZoneEntry = {
      id: crypto.randomUUID(),
      name: String(form.get('name')).trim().replace(/\s+/g, ' '),
      zoneType: String(form.get('zoneType')),
      capacity: Number(form.get('capacity')) || undefined,
      description: String(form.get('description')).trim() || undefined,
    };
    updateDraft({ ...draft, zones: [...draft.zones, entry] });
    event.currentTarget.reset();
  };
  const addAnimal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const errors = validateAnimal(form, draft.animals);
    const dateInput = event.currentTarget.elements.namedItem(
      'birthDate',
    ) as HTMLInputElement | null;
    if (dateInput?.validity.badInput)
      errors.birthDate = 'La fecha está incompleta: complétala o bórrala.';
    if (hasErrors(errors)) return rejectForm(event.currentTarget, errors);
    const entry: AnimalEntry = {
      id: crypto.randomUUID(),
      code: String(form.get('code')).trim().toUpperCase(),
      earTag: String(form.get('earTag')).trim().toUpperCase(),
      breed: String(form.get('breed')),
      sex: String(form.get('sex')),
      birthDate: String(form.get('birthDate')) || undefined,
      initialWeight: Number(form.get('initialWeight')) || undefined,
      zoneEntryId: String(form.get('zoneEntryId')) || undefined,
      estimatedValue: Number(form.get('estimatedValue')) || undefined,
    };
    updateDraft({ ...draft, animals: [...draft.animals, entry] });
    event.currentTarget.reset();
  };
  const addCollaborator = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = collaboratorEmail.trim().toLowerCase();
    const emailError = validateCollaborator(
      email,
      user.email,
      draft.collaborators.map((item) => item.email),
    );
    if (emailError) return rejectForm(event.currentTarget, { collaboratorEmail: emailError });
    if (memberLimit !== null && memberLimit >= 0 && draft.collaborators.length >= memberLimit)
      return rejectForm(event.currentTarget, {
        collaboratorEmail: `Tu plan permite hasta ${memberLimit} colaborador${memberLimit === 1 ? '' : 'es'}. Cambia de plan más adelante para invitar a más.`,
      });
    const entry: CollaboratorEntry = { id: crypto.randomUUID(), email, role: collaboratorRole };
    updateDraft({ ...draft, collaborators: [...draft.collaborators, entry] });
    setCollaboratorEmail('');
    setError('');
  };
  const remove = (collection: 'zones' | 'animals' | 'collaborators', id: string) =>
    updateDraft({ ...draft, [collection]: draft[collection].filter((item) => item.id !== id) });

  const finish = async () => {
    setSaving(true);
    setError('');
    try {
      // El plan elegido empieza como prueba gratuita; el cobro llega al terminar la prueba.
      await authApi.completeOnboarding({
        ...draft,
        planCode: (sessionStorage.getItem('selectedPlan') ?? 'basic').toUpperCase(),
      });
      persistentSession.saveUser({ ...user, onboardingCompleted: true });
      sessionStorage.removeItem('onboardingDraft');
      sessionStorage.removeItem('selectedPlan');
      sessionStorage.removeItem('selectedPlanName');
      window.location.replace('/propietario/dashboard');
    } catch (caught) {
      setError(getFormError(caught));
      setSaving(false);
    }
  };

  const countries = Object.keys(ranchLocations);
  const departments = Object.keys(
    ranchLocations[draft.country as keyof typeof ranchLocations] ?? {},
  );
  const cities = draft.department
    ? ((
        ranchLocations[draft.country as keyof typeof ranchLocations] as Record<
          string,
          readonly string[]
        >
      )[draft.department] ?? [])
    : [];
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>GanadoIA</div>
        <p>Configuración inicial · Paso {step} de 5</p>
      </header>
      <div className={styles.progress}>
        {[1, 2, 3, 4, 5].map((item) => (
          <span key={item} className={`${styles.bar} ${item <= step ? styles.active : ''}`} />
        ))}
      </div>
      <section className={styles.card} key={step}>
        {error && <div className={styles.error}>{error}</div>}
        {step === 1 && (
          <>
            <h1>Tu organización y primer rancho</h1>
            <p>La cuenta se registrará como Propietario de rancho.</p>
            <form
              className={styles.form}
              onSubmit={saveOrganization}
              onInput={clearFieldError}
              onBlur={checkOnBlur(validateOrganization)}
              noValidate
            >
              <label className={styles.field}>
                Nombre de la organización *
                <input
                  name="organizationName"
                  {...spaceCleanup(sanitizeBusinessName)}
                  defaultValue={draft.organizationName}
                  maxLength={100}
                  placeholder="Ej. Ganadera Los Álamos"
                  {...invalid('organizationName')}
                />
                {fieldError('organizationName')}
              </label>
              <label className={styles.field}>
                {taxIdLabel[draft.country] ?? 'NIT / CUIT / RFC'} (opcional)
                <input
                  name="taxId"
                  inputMode={draft.country === 'México' ? 'text' : 'numeric'}
                  {...spaceCleanup((value) => sanitizeTaxId(value, draft.country))}
                  defaultValue={draft.taxId}
                  maxLength={20}
                  placeholder={taxIdPlaceholder(draft.country)}
                  {...invalid('taxId')}
                />
                {fieldError('taxId')}
              </label>
              <label className={styles.field}>
                Nombre del primer rancho *
                <input
                  name="ranchName"
                  {...spaceCleanup(sanitizeBusinessName)}
                  defaultValue={draft.ranchName}
                  maxLength={100}
                  placeholder="Ej. Estancia San José"
                  {...invalid('ranchName')}
                />
                {fieldError('ranchName')}
              </label>
              <div className={styles.row}>
                <label className={styles.field}>
                  País de tu cuenta
                  <select
                    name="country"
                    value={draft.country}
                    onChange={(event) =>
                      updateDraft({
                        ...draft,
                        country: event.target.value,
                        department: '',
                        city: '',
                      })
                    }
                  >
                    {/* El rancho queda en el país con el que se registró la cuenta. */}
                    {countries
                      .filter((item) => !user?.country || item === user.country)
                      .map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                  </select>
                </label>
                <label className={styles.field}>
                  Departamento, estado o provincia *
                  <select
                    name="department"
                    value={draft.department}
                    onChange={(event) =>
                      updateDraft({ ...draft, department: event.target.value, city: '' })
                    }
                    {...invalid('department')}
                  >
                    <option value="">Selecciona una opción</option>
                    {departments.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  {fieldError('department')}
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Ciudad o municipio *
                  <select
                    name="city"
                    value={draft.city}
                    onChange={(event) => updateDraft({ ...draft, city: event.target.value })}
                    disabled={!draft.department}
                    {...invalid('city')}
                  >
                    <option value="">
                      {draft.department ? 'Selecciona una opción' : 'Elige primero el departamento'}
                    </option>
                    {cities.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  {fieldError('city')}
                </label>
                <label className={styles.field}>
                  Superficie en hectáreas (opcional)
                  <input
                    name="surface"
                    inputMode="decimal"
                    autoComplete="off"
                    onInput={(event) =>
                      keepValid(event, sanitizeDecimal(event.currentTarget.value, 2, 7))
                    }
                    defaultValue={draft.surface}
                    placeholder="Ej. 850"
                    {...invalid('surface')}
                  />
                  {fieldError('surface')}
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Tipo de producción
                  <select name="productionType" defaultValue={draft.productionType}>
                    {productionTypes.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <span />
              </div>
              <div className={styles.actions}>
                <span />
                <button className={styles.button}>Continuar</button>
              </div>
            </form>
          </>
        )}

        {step === 2 && (
          <>
            <h1>Zonas y corrales</h1>
            <p className={styles.count}>{draft.zones.length} registro(s) agregado(s)</p>
            <form
              className={styles.entryForm}
              onSubmit={addZone}
              onInput={clearFieldError}
              onBlur={checkOnBlur((data) =>
                validateZone(
                  data,
                  draft.zones.map((zone) => zone.name),
                ),
              )}
              noValidate
            >
              <div className={styles.row}>
                <label className={styles.field}>
                  Nombre *
                  <input
                    name="name"
                    {...spaceCleanup(sanitizeBusinessName)}
                    placeholder="Ej. Potrero Norte"
                    maxLength={100}
                    {...invalid('name')}
                  />
                  {fieldError('name')}
                </label>
                <label className={styles.field}>
                  Tipo *
                  <select name="zoneType" required>
                    {zoneTypes.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                Capacidad de animales (opcional)
                <input
                  name="capacity"
                  inputMode="numeric"
                  autoComplete="off"
                  onInput={(event) =>
                    keepValid(event, sanitizeInteger(event.currentTarget.value, 6))
                  }
                  placeholder="Ej. 80"
                  {...invalid('capacity')}
                />
                {fieldError('capacity')}
              </label>
              <label className={styles.field}>
                Descripción (opcional)
                <textarea
                  name="description"
                  {...spaceCleanup(sanitizeFreeText)}
                  maxLength={500}
                  placeholder="Características o uso de esta zona"
                  {...invalid('description')}
                />
                {fieldError('description')}
              </label>
              <button className={styles.button}>+ Agregar zona y corral</button>
            </form>
            <ul className={styles.list}>
              {draft.zones.map((item) => (
                <li className={styles.listItem} key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      {zoneTypes.find((type) => type.value === item.zoneType)?.label ??
                        item.zoneType}
                      {item.capacity ? ` · Capacidad: ${item.capacity}` : ''}
                    </small>
                  </div>
                  <button className={styles.remove} onClick={() => remove('zones', item.id)}>
                    Eliminar
                  </button>
                </li>
              ))}
            </ul>
            <div className={styles.actions}>
              <button
                className={`${styles.button} ${styles.secondary}`}
                onClick={() => goToStep(1)}
              >
                Atrás
              </button>
              <button className={styles.button} onClick={() => goToStep(3)}>
                Continuar
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1>Registra tus animales</h1>
            <p className={styles.count}>{draft.animals.length} animal(es) agregado(s)</p>
            <form
              className={styles.entryForm}
              onSubmit={addAnimal}
              onInput={clearFieldError}
              onBlur={checkOnBlur((data) => validateAnimal(data, draft.animals))}
              noValidate
            >
              <div className={styles.row}>
                <label className={styles.field}>
                  Código del animal *
                  <input
                    name="code"
                    {...spaceCleanup(sanitizeIdentifier)}
                    maxLength={20}
                    placeholder="Ej. A-001"
                    {...invalid('code')}
                  />
                  {fieldError('code')}
                </label>
                <label className={styles.field}>
                  Caravana *
                  <input
                    name="earTag"
                    {...spaceCleanup(sanitizeIdentifier)}
                    maxLength={20}
                    placeholder="Ej. BO-12345"
                    {...invalid('earTag')}
                  />
                  {fieldError('earTag')}
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Sexo *
                  <select name="sex" required>
                    <option value="Macho">Macho</option>
                    <option value="Hembra">Hembra</option>
                  </select>
                </label>
                <label className={styles.field}>
                  Raza *
                  <select name="breed" defaultValue="" {...invalid('breed')}>
                    <option value="" disabled>
                      Selecciona una raza
                    </option>
                    {cattleBreeds.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  {fieldError('breed')}
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Fecha de nacimiento (opcional)
                  <input
                    name="birthDate"
                    type="date"
                    min={oldestBirthDate()}
                    max={new Date().toISOString().slice(0, 10)}
                    {...invalid('birthDate')}
                  />
                  {fieldError('birthDate')}
                </label>
                <label className={styles.field}>
                  Peso inicial en kg (opcional)
                  <input
                    name="initialWeight"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Ej. 320"
                    onInput={(event) =>
                      keepValid(event, sanitizeDecimal(event.currentTarget.value, 2, 4))
                    }
                    {...invalid('initialWeight')}
                  />
                  {fieldError('initialWeight')}
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Zona actual (opcional)
                  <select name="zoneEntryId">
                    <option value="">Sin asignar</option>
                    {draft.zones.map((zone) => (
                      <option value={zone.id} key={zone.id}>
                        {zone.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  Valor estimado (opcional)
                  <input
                    name="estimatedValue"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Ej. 4500"
                    onInput={(event) =>
                      keepValid(event, sanitizeDecimal(event.currentTarget.value, 2, 10))
                    }
                    {...invalid('estimatedValue')}
                  />
                  {fieldError('estimatedValue')}
                </label>
              </div>
              <button className={styles.button}>+ Agregar animal</button>
            </form>
            <ul className={styles.list}>
              {draft.animals.map((item) => (
                <li className={styles.listItem} key={item.id}>
                  <div>
                    <strong>
                      {item.code} · Caravana {item.earTag}
                    </strong>
                    <small>
                      {item.breed} · {item.sex}
                      {item.initialWeight ? ` · ${item.initialWeight} kg` : ''}
                    </small>
                  </div>
                  <button className={styles.remove} onClick={() => remove('animals', item.id)}>
                    Eliminar
                  </button>
                </li>
              ))}
            </ul>
            <button className={styles.skip} onClick={() => goToStep(4)}>
              Omitir registro de animales
            </button>
            <div className={styles.actions}>
              <button
                className={`${styles.button} ${styles.secondary}`}
                onClick={() => goToStep(2)}
              >
                Atrás
              </button>
              <button className={styles.button} onClick={() => goToStep(4)}>
                Continuar
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1>Invita colaboradores</h1>
            <p className={styles.count}>
              {draft.collaborators.length}
              {memberLimit !== null && memberLimit >= 0 ? ` de ${memberLimit}` : ''} invitación(es)
              preparada(s)
            </p>
            <form
              className={styles.entryForm}
              onSubmit={addCollaborator}
              onInput={clearFieldError}
              onBlur={checkOnBlur((data) => ({
                collaboratorEmail: validateCollaborator(
                  String(data.get('collaboratorEmail') ?? ''),
                  user.email,
                  draft.collaborators.map((item) => item.email),
                ),
              }))}
              noValidate
            >
              <label className={styles.field}>
                Correo del colaborador *
                <input
                  name="collaboratorEmail"
                  type="email"
                  inputMode="email"
                  maxLength={191}
                  placeholder="colaborador@gmail.com"
                  value={collaboratorEmail}
                  onChange={(event) => setCollaboratorEmail(event.target.value.replace(/\s/g, ''))}
                  {...invalid('collaboratorEmail')}
                />
                {fieldError('collaboratorEmail')}
                {fieldErrors.collaboratorEmail && suggestEmail(collaboratorEmail) && (
                  <button
                    type="button"
                    className={styles.suggestion}
                    onClick={() => {
                      setCollaboratorEmail(suggestEmail(collaboratorEmail));
                      setFieldErrors((current) => ({ ...current, collaboratorEmail: '' }));
                    }}
                  >
                    Usar {suggestEmail(collaboratorEmail)}
                  </button>
                )}
              </label>
              <label className={styles.field}>
                Rol
                <select
                  value={collaboratorRole}
                  onChange={(event) => setCollaboratorRole(event.target.value)}
                >
                  {collaboratorRoles.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
              <button className={styles.button}>+ Agregar colaborador</button>
            </form>
            <ul className={styles.list}>
              {draft.collaborators.map((item) => (
                <li className={styles.listItem} key={item.id}>
                  <div>
                    <strong>{item.email}</strong>
                    <small>
                      {collaboratorRoles.find((role) => role.value === item.role)?.label}
                    </small>
                  </div>
                  <button
                    className={styles.remove}
                    onClick={() => remove('collaborators', item.id)}
                  >
                    Eliminar
                  </button>
                </li>
              ))}
            </ul>
            <button className={styles.skip} onClick={() => goToStep(5)}>
              Omitir invitaciones
            </button>
            <div className={styles.actions}>
              <button
                className={`${styles.button} ${styles.secondary}`}
                onClick={() => goToStep(3)}
              >
                Atrás
              </button>
              <button className={styles.button} onClick={() => goToStep(5)}>
                Continuar
              </button>
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <h1>Resumen</h1>
            <div className={styles.success}>
              <CheckCircle2 aria-hidden="true" />
              ¡Configuración completada! Tu rancho está listo para usarse.
            </div>
            <div className={styles.summary}>
              <span>Organización:</span>
              <strong>{draft.organizationName}</strong>
              <span>Rancho:</span>
              <strong>{draft.ranchName}</strong>
              <span>Ubicación:</span>
              <strong>
                {draft.city}, {draft.country}
              </strong>
              <span>Zonas/corrales:</span>
              <strong>{draft.zones.length}</strong>
              <span>Animales:</span>
              <strong>{draft.animals.length}</strong>
              <span>Colaboradores:</span>
              <strong>{draft.collaborators.length}</strong>
            </div>
            <div className={styles.actions}>
              <button
                className={`${styles.button} ${styles.secondary}`}
                onClick={() => goToStep(4)}
              >
                Atrás
              </button>
              <button className={styles.button} disabled={saving} onClick={finish}>
                {saving ? 'Guardando…' : 'Ir a mi rancho'}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
