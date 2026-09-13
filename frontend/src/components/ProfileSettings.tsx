import { useState, type FormEvent } from 'react';
import { Save, UserRound } from 'lucide-react';
import { ownerDashboardApi } from '../controllers/owner-dashboard.controller';
import type { AuthUser } from '../models/auth.model';
import { persistentSession } from '../models/session.model';
import { getFormError } from '../views/auth/form-error';
import type { FeedbackNotice } from './FeedbackToast';
import styles from './ProfileSettings.module.css';

export function ProfileSettings({
  user,
  notify,
  onUpdated,
}: {
  user: AuthUser;
  notify: (notice: FeedbackNotice) => void;
  onUpdated: (user: AuthUser) => void;
}) {
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      firstName: String(data.get('firstName') ?? ''),
      lastName: String(data.get('lastName') ?? ''),
      phone: String(data.get('phone') ?? ''),
      country: String(data.get('country') ?? ''),
    };
    setSaving(true);
    try {
      const result = await ownerDashboardApi.updateProfile(input);
      const updated = { ...user, ...input } as AuthUser;
      persistentSession.saveUser(updated);
      onUpdated(updated);
      notify({ kind: 'success', message: result.message });
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className={styles.card}>
      <div className={styles.intro}>
        <span className={styles.avatar}>
          <UserRound />
        </span>
        <div>
          <h2>Información personal</h2>
          <p>Actualiza los datos visibles de tu cuenta.</p>
        </div>
      </div>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          Nombre
          <input name="firstName" defaultValue={user.firstName} required minLength={2} />
        </label>
        <label className={styles.field}>
          Apellido
          <input name="lastName" defaultValue={user.lastName} required minLength={2} />
        </label>
        <label className={styles.field}>
          Teléfono
          <input name="phone" defaultValue={user.phone ?? ''} />
        </label>
        <label className={styles.field}>
          País
          <select name="country" defaultValue={user.country ?? 'Bolivia'}>
            <option>Bolivia</option>
            <option>Argentina</option>
            <option>México</option>
            <option>Chile</option>
          </select>
        </label>
        <label className={`${styles.field} ${styles.wide}`}>
          Correo electrónico
          <input value={user.email} readOnly disabled />
        </label>
        <div className={styles.actions}>
          <button className={styles.save} disabled={saving}>
            <Save size={18} /> {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </section>
  );
}
