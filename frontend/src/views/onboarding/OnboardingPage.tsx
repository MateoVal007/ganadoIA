import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { authApi } from '../../controllers/auth.controller';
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

  if (!user || !persistentSession.token()) return <Navigate to="/login" replace />;
  if (user.onboardingCompleted) return <DashboardRedirect />;

  const updateDraft = (next: OnboardingDraft) => {
    setDraft(next);
    sessionStorage.setItem('onboardingDraft', JSON.stringify(next));
  };

  const saveOrganization = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    updateDraft({
      ...draft,
      organizationName: String(data.get('organizationName')),
      taxId: String(data.get('taxId')),
      ranchName: String(data.get('ranchName')),
      country: String(data.get('country')),
      department: String(data.get('department')),
      city: String(data.get('city')),
      surface: String(data.get('surface')),
      productionType: String(data.get('productionType')),
    });
    setStep(2);
  };

  const addZone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const entry: ZoneEntry = {
      id: crypto.randomUUID(),
      name: String(form.get('name')).trim(),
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
    const entry: AnimalEntry = {
      id: crypto.randomUUID(),
      code: String(form.get('code')).trim(),
      earTag: String(form.get('earTag')).trim(),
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
    if (draft.collaborators.some((item) => item.email === email)) {
      setError('Ese colaborador ya está en la lista.');
      return;
    }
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
      await authApi.completeOnboarding({
        ...draft,
        planCode: 'BASIC',
      });
      persistentSession.saveUser({ ...user, onboardingCompleted: true });
      persistentSession.saveRanch(draft);
      sessionStorage.removeItem('onboardingDraft');
      const selected = sessionStorage.getItem('selectedPlan') ?? 'basic';
      if (selected.toLowerCase() !== 'basic') {
        const available = await ownerDashboardApi.plans(draft.country);
        const plan = available.find(
          (item) => String(item.code).toLowerCase() === selected.toLowerCase(),
        );
        if (plan) {
          sessionStorage.setItem('changePlan', JSON.stringify(plan));
          sessionStorage.removeItem('selectedPlan');
          window.location.replace('/cambiar-plan');
          return;
        }
      }
      sessionStorage.removeItem('selectedPlan');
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
            <form className={styles.form} onSubmit={saveOrganization}>
              <label className={styles.field}>
                Nombre de la organización *
                <input name="organizationName" defaultValue={draft.organizationName} required />
              </label>
              <label className={styles.field}>
                NIT / CUIT / RFC
                <input name="taxId" defaultValue={draft.taxId} />
              </label>
              <label className={styles.field}>
                Nombre del primer rancho *
                <input name="ranchName" defaultValue={draft.ranchName} required />
              </label>
              <div className={styles.row}>
                <label className={styles.field}>
                  País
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
                    {countries.map((item) => (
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
                    required
                  >
                    <option value="">Selecciona una opción</option>
                    {departments.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Ciudad o municipio *
                  <select
                    name="city"
                    value={draft.city}
                    onChange={(event) => updateDraft({ ...draft, city: event.target.value })}
                    required
                  >
                    <option value="">Selecciona una opción</option>
                    {cities.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  Superficie (hectáreas)
                  <input
                    name="surface"
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={draft.surface}
                    placeholder="Ej. 850"
                  />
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
            <form className={styles.entryForm} onSubmit={addZone}>
              <div className={styles.row}>
                <label className={styles.field}>
                  Nombre *
                  <input name="name" placeholder="Ej. Potrero Norte" required />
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
                Capacidad de animales
                <input name="capacity" type="number" min="1" placeholder="Ej. 80" />
              </label>
              <label className={styles.field}>
                Descripción
                <textarea name="description" placeholder="Características o uso de esta zona" />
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
              <button className={`${styles.button} ${styles.secondary}`} onClick={() => setStep(1)}>
                Atrás
              </button>
              <button className={styles.button} onClick={() => setStep(3)}>
                Continuar
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1>Registra tus animales</h1>
            <p className={styles.count}>{draft.animals.length} animal(es) agregado(s)</p>
            <form className={styles.entryForm} onSubmit={addAnimal}>
              <div className={styles.row}>
                <label className={styles.field}>
                  Código del animal *
                  <input name="code" maxLength={100} required />
                </label>
                <label className={styles.field}>
                  Caravana *
                  <input name="earTag" maxLength={100} required />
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
                  <select name="breed" defaultValue="" required>
                    <option value="" disabled>
                      Selecciona una raza
                    </option>
                    {cattleBreeds.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Fecha de nacimiento
                  <input name="birthDate" type="date" max={new Date().toISOString().slice(0, 10)} />
                </label>
                <label className={styles.field}>
                  Peso inicial (kg)
                  <input name="initialWeight" type="number" min="1" max="5000" step="0.01" />
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Zona actual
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
                  Valor estimado
                  <input name="estimatedValue" type="number" min="0" step="0.01" />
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
            <button className={styles.skip} onClick={() => setStep(4)}>
              Omitir registro de animales
            </button>
            <div className={styles.actions}>
              <button className={`${styles.button} ${styles.secondary}`} onClick={() => setStep(2)}>
                Atrás
              </button>
              <button className={styles.button} onClick={() => setStep(4)}>
                Continuar
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1>Invita colaboradores</h1>
            <p className={styles.count}>{draft.collaborators.length} invitación(es) preparada(s)</p>
            <form className={styles.entryForm} onSubmit={addCollaborator}>
              <label className={styles.field}>
                Correo del colaborador
                <input
                  type="email"
                  value={collaboratorEmail}
                  onChange={(event) => setCollaboratorEmail(event.target.value)}
                  required
                />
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
            <button className={styles.skip} onClick={() => setStep(5)}>
              Omitir invitaciones
            </button>
            <div className={styles.actions}>
              <button className={`${styles.button} ${styles.secondary}`} onClick={() => setStep(3)}>
                Atrás
              </button>
              <button className={styles.button} onClick={() => setStep(5)}>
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
              <button className={`${styles.button} ${styles.secondary}`} onClick={() => setStep(4)}>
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
