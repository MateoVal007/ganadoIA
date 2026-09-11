import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { authApi } from '../../controllers/auth.controller';
import type { AuthUser } from '../../models/auth.model';
import {
  collaboratorRoles,
  productionTypes,
  type OnboardingDraft,
} from '../../models/onboarding.model';
import { getFormError } from '../auth/form-error';
import styles from './Onboarding.module.css';

const emptyDraft: OnboardingDraft = {
  organizationName: '',
  taxId: '',
  ranchName: '',
  country: '',
  city: '',
  surface: '',
  productionType: 'Engorde',
  zoneName: '',
  corralName: '',
  animalTag: '',
  animalBreed: '',
  animalSex: 'Hembra',
  collaboratorEmail: '',
  collaboratorRole: 'FIELD_COLLABORATOR',
};

function DashboardRedirect() {
  useEffect(() => window.location.replace('/dashboard.html'), []);
  return null;
}

export function OnboardingPage() {
  const rawUser = sessionStorage.getItem('authUser');
  const user = rawUser ? (JSON.parse(rawUser) as AuthUser) : null;
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    const saved = sessionStorage.getItem('onboardingDraft');
    return saved
      ? (JSON.parse(saved) as OnboardingDraft)
      : { ...emptyDraft, country: user?.country ?? 'Bolivia' };
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  if (!user || !sessionStorage.getItem('accessToken')) return <Navigate to="/login" replace />;
  if (user.onboardingCompleted) return <DashboardRedirect />;

  const saveForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = { ...draft };
    data.forEach((value, key) => {
      (next as unknown as Record<string, string>)[key] = String(value);
    });
    setDraft(next);
    sessionStorage.setItem('onboardingDraft', JSON.stringify(next));
    setStep((value) => Math.min(5, value + 1));
  };
  const skip = () => setStep((value) => Math.min(5, value + 1));
  const finish = async () => {
    setSaving(true);
    setError('');
    try {
      await authApi.completeOnboarding();
      const next = { ...user, onboardingCompleted: true };
      sessionStorage.setItem('authUser', JSON.stringify(next));
      sessionStorage.removeItem('onboardingDraft');
      window.location.replace('/dashboard.html');
    } catch (caught) {
      setError(getFormError(caught));
      setSaving(false);
    }
  };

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
            <form className={styles.form} onSubmit={saveForm}>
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
                  <input name="country" value={draft.country} readOnly />
                </label>
                <label className={styles.field}>
                  Ciudad / Departamento *<input name="city" defaultValue={draft.city} required />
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
            <form className={styles.form} onSubmit={saveForm}>
              <div className={styles.row}>
                <label className={styles.field}>
                  Nombre de la zona
                  <input
                    name="zoneName"
                    defaultValue={draft.zoneName}
                    placeholder="Zona Norte"
                    required
                  />
                </label>
                <label className={styles.field}>
                  Nombre del corral
                  <input
                    name="corralName"
                    defaultValue={draft.corralName}
                    placeholder="Corral 1"
                    required
                  />
                </label>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.secondary + ' ' + styles.button}
                  onClick={() => setStep(1)}
                >
                  Atrás
                </button>
                <button className={styles.button}>Continuar</button>
              </div>
            </form>
          </>
        )}
        {step === 3 && (
          <>
            <h1>Registra tu primer animal</h1>
            <form className={styles.form} onSubmit={saveForm}>
              <div className={styles.row}>
                <label className={styles.field}>
                  Número de arete
                  <input name="animalTag" defaultValue={draft.animalTag} required />
                </label>
                <label className={styles.field}>
                  Raza
                  <input name="animalBreed" defaultValue={draft.animalBreed} required />
                </label>
              </div>
              <label className={styles.field}>
                Sexo
                <select name="animalSex" defaultValue={draft.animalSex}>
                  <option>Hembra</option>
                  <option>Macho</option>
                </select>
              </label>
              <button type="button" className={styles.skip} onClick={skip}>
                Omitir registro de animales
              </button>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.secondary + ' ' + styles.button}
                  onClick={() => setStep(2)}
                >
                  Atrás
                </button>
                <button className={styles.button}>Continuar</button>
              </div>
            </form>
          </>
        )}
        {step === 4 && (
          <>
            <h1>Invita colaboradores</h1>
            <form className={styles.form} onSubmit={saveForm}>
              <label className={styles.field}>
                Correo del colaborador
                <input
                  name="collaboratorEmail"
                  type="email"
                  defaultValue={draft.collaboratorEmail}
                  required
                />
              </label>
              <label className={styles.field}>
                Rol
                <select name="collaboratorRole" defaultValue={draft.collaboratorRole}>
                  {collaboratorRoles.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className={styles.skip} onClick={skip}>
                Omitir invitación a colaboradores
              </button>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.secondary + ' ' + styles.button}
                  onClick={() => setStep(3)}
                >
                  Atrás
                </button>
                <button className={styles.button}>Continuar</button>
              </div>
            </form>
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
              <span>País:</span>
              <strong>{draft.country}</strong>
              <span>Plan:</span>
              <strong>Prueba gratuita (10 días)</strong>
              <span>Rol:</span>
              <strong>Propietario de rancho</strong>
            </div>
            <div className={styles.actions}>
              <button className={styles.secondary + ' ' + styles.button} onClick={() => setStep(4)}>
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
