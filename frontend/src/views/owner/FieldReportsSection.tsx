import type { ModuleActionProps } from './module-types';
import { useState, type FormEvent } from 'react';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { num, text, date } from '../../utils/owner-format';
import { getFormError } from '../../controllers/form-error.controller';
import styles from './OwnerDashboard.module.css';
import { Card, Empty } from './DashboardWidgets';
import { LoaderCircle, Send } from 'lucide-react';
import { persistentSession } from '../../models/session.model';
import { RoleAction } from './RoleAction';

export function Campo({ data, canWrite, onChanged, notify }: ModuleActionProps) {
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
            <button type="submit" className={styles.primary} disabled={saving}>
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
