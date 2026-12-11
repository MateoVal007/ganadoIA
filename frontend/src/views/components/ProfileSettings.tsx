import { useState, type FormEvent } from 'react';
import { KeyRound, Save, UserRound } from 'lucide-react';
import { authApi } from '../../controllers/auth.controller';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import type { AuthUser } from '../../models/auth.model';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../../controllers/form-error.controller';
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
  const [profileImageData, setProfileImageData] = useState(user.profileImageData ?? '');
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      firstName: String(data.get('firstName') ?? ''),
      lastName: String(data.get('lastName') ?? ''),
      phone: String(data.get('phone') ?? ''),
      country: String(data.get('country') ?? ''),
      profileImageData: profileImageData || undefined,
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
  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get('currentPassword') ?? '');
    const newPassword = String(data.get('newPassword') ?? '');
    const confirmation = String(data.get('confirmation') ?? '');
    if (newPassword !== confirmation) {
      notify({ kind: 'error', message: 'La confirmación no coincide con la nueva contraseña.' });
      return;
    }
    setChangingPassword(true);
    try {
      const result = await authApi.changePassword(currentPassword, newPassword);
      form.reset();
      notify({ kind: 'success', message: result.message });
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setChangingPassword(false);
    }
  }
  return (
    <div className={styles.stack}>
      <section className={styles.card}>
        <div className={styles.intro}>
          <span className={styles.avatar}>
            {profileImageData ? <img src={profileImageData} alt="Foto de perfil" /> : <UserRound />}
          </span>
          <div>
            <h2>Información personal</h2>
            <p>Actualiza los datos visibles de tu cuenta.</p>
          </div>
        </div>
        <form className={styles.form} onSubmit={submit}>
          <label className={`${styles.field} ${styles.wide}`}>
            Foto de perfil
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 3_000_000) {
                  notify({ kind: 'error', message: 'La imagen no puede superar 3 MB.' });
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setProfileImageData(String(reader.result));
                reader.readAsDataURL(file);
              }}
            />
          </label>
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
            <button type="submit" className={styles.save} disabled={saving}>
              <Save size={18} /> {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </section>
      <section className={styles.card}>
        <div className={styles.intro}>
          <span className={styles.avatar}>
            <KeyRound />
          </span>
          <div>
            <h2>Cambiar contraseña</h2>
            <p>Confirma tu contraseña actual antes de establecer una nueva.</p>
          </div>
        </div>
        <form className={styles.form} onSubmit={submitPassword}>
          <label className={`${styles.field} ${styles.wide}`}>
            Contraseña actual
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label className={styles.field}>
            Nueva contraseña
            <input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <label className={styles.field}>
            Confirmar nueva contraseña
            <input
              name="confirmation"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <div className={styles.actions}>
            <button type="submit" className={styles.save} disabled={changingPassword}>
              <KeyRound size={18} /> {changingPassword ? 'Actualizando…' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
