import type { OwnerData } from '../../models/owner-dashboard.model';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { useState, type FormEvent, type ReactNode } from 'react';
import { getFormError } from '../../controllers/form-error.controller';
import styles from './OwnerDashboard.module.css';
import { UserPlus, UserMinus, X, LoaderCircle, Send } from 'lucide-react';
import { Card, Table, Status } from './DashboardWidgets';
import { text, date, num } from '../../utils/owner-format';

export function Colaboradores({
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
  const [roleError, setRoleError] = useState('');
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
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              setRoleError('');
              setOpen(true);
            }}
          >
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
          role="presentation"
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
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setMemberToRemove(null)}
                disabled={saving}
              >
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
        <div
          role="presentation"
          className={styles.modalBackdrop}
          onMouseDown={() => !saving && setOpen(false)}
        >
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
                  <select
                    name="role"
                    required
                    defaultValue=""
                    aria-invalid={Boolean(roleError)}
                    aria-describedby={roleError ? 'invitation-role-error' : undefined}
                    onInvalid={() => setRoleError('Selecciona un rol para enviar la invitación.')}
                    onChange={() => setRoleError('')}
                  >
                    <option value="" disabled>
                      Selecciona un rol
                    </option>
                    <option value="CO_OWNER">Co-Propietario</option>
                    <option value="VETERINARIAN">Veterinario</option>
                    <option value="FIELD_COLLABORATOR">Colaborador de campo</option>
                    <option value="PARTNER">Socio</option>
                  </select>
                  {roleError && (
                    <small id="invitation-role-error" role="alert" className={styles.fieldError}>
                      {roleError}
                    </small>
                  )}
                </label>
              </div>
              <p className={styles.muted}>
                Si la persona ya tiene una cuenta, conservará el mismo rol en todos los ranchos.
              </p>
              <footer>
                <button type="button" disabled={saving} onClick={() => setOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className={styles.primary} disabled={saving}>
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
