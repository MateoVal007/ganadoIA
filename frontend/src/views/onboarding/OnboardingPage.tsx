import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import type { AuthUser } from '../../models/auth.model';
import { persistentSession } from '../../models/session.model';
import {
  cattleBreeds,
  collaboratorRoles,
  productionTypes,
  subdivisions,
  type AnimalEntry,
  type CollaboratorEntry,
  type OnboardingDraft,
  type ZoneEntry,
} from '../../models/onboarding.model';
import { getFormError } from '../auth/form-error';
import styles from './Onboarding.module.css';

const emptyDraft = (country: string): OnboardingDraft => ({
  organizationName: '',
  taxId: '',
  ranchName: '',
  country,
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
    const saved = JSON.parse(
      sessionStorage.getItem('onboardingDraft') ?? '{}',
    ) as Partial<OnboardingDraft>;
    return {
      ...emptyDraft(country),
      ...saved,
      country,
      zones: Array.isArray(saved.zones) ? saved.zones : [],
      animals: Array.isArray(saved.animals) ? saved.animals : [],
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
  const [zoneName, setZoneName] = useState('');
  const [corralName, setCorralName] = useState('');
  const [tag, setTag] = useState('');
  const [breed, setBreed] = useState(cattleBreeds[0]);
  const [sex, setSex] = useState('Hembra');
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
      city: String(data.get('city')),
      surface: String(data.get('surface')),
      productionType: String(data.get('productionType')),
    });
    setStep(2);
  };

  const addZone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entry: ZoneEntry = {
      id: crypto.randomUUID(),
      zoneName: zoneName.trim(),
      corralName: corralName.trim(),
    };
    updateDraft({ ...draft, zones: [...draft.zones, entry] });
    setZoneName('');
    setCorralName('');
  };
  const addAnimal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entry: AnimalEntry = { id: crypto.randomUUID(), tag: tag.trim(), breed, sex };
    updateDraft({ ...draft, animals: [...draft.animals, entry] });
    setTag('');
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
        planCode: sessionStorage.getItem('selectedPlan') ?? 'standard',
      });
      persistentSession.saveUser({ ...user, onboardingCompleted: true });
      persistentSession.saveRanch(draft);
      sessionStorage.removeItem('onboardingDraft');
      window.location.replace('/propietario/dashboard');
    } catch (caught) {
      setError(getFormError(caught));
      setSaving(false);
    }
  };

  const list = subdivisions[draft.country] ?? [];
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>G · GanadoIA</div>
        <p>Configuración inicial — Paso {step} de 5</p>
      </header>
      <div className={styles.progress}>
        {[1, 2, 3, 4, 5].map((item) => (
          <span key={item} className={`${styles.bar} ${item <= step ? styles.active : ''}`} />
        ))}
      </div>
      <section className={styles.card}>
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
                  <input value={draft.country} readOnly />
                </label>
                <label className={styles.field}>
                  Ciudad / Departamento *
                  <select name="city" defaultValue={draft.city} required>
                    <option value="">Selecciona una opción</option>
                    {list.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={styles.row}>
                <label className={styles.field}>
                  Superficie
                  <input
                    name="surface"
                    defaultValue={draft.surface}
                    placeholder="Ej. 850 hectáreas"
                  />
                </label>
                <label className={styles.field}>
                  Tipo de producción
                  <select name="productionType" defaultValue={draft.productionType}>
                    {productionTypes.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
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
                  Nombre de la zona
                  <input
                    value={zoneName}
                    onChange={(event) => setZoneName(event.target.value)}
                    required
                  />
                </label>
                <label className={styles.field}>
                  Nombre del corral
                  <input
                    value={corralName}
                    onChange={(event) => setCorralName(event.target.value)}
                    required
                  />
                </label>
              </div>
              <button className={styles.button}>+ Agregar zona y corral</button>
            </form>
            <ul className={styles.list}>
              {draft.zones.map((item) => (
                <li className={styles.listItem} key={item.id}>
                  <div>
                    <strong>{item.zoneName}</strong>
                    <small>{item.corralName}</small>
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
                  Número de arete
                  <input value={tag} onChange={(event) => setTag(event.target.value)} required />
                </label>
                <label className={styles.field}>
                  Raza
                  <select value={breed} onChange={(event) => setBreed(event.target.value)}>
                    {cattleBreeds.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                Sexo
                <select value={sex} onChange={(event) => setSex(event.target.value)}>
                  <option>Hembra</option>
                  <option>Macho</option>
                </select>
              </label>
              <button className={styles.button}>+ Agregar animal</button>
            </form>
            <ul className={styles.list}>
              {draft.animals.map((item) => (
                <li className={styles.listItem} key={item.id}>
                  <div>
                    <strong>Arete {item.tag}</strong>
                    <small>
                      {item.breed} · {item.sex}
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
              ✓ ¡Configuración completada! Tu rancho está listo para usarse.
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
