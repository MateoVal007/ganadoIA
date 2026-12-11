import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  LoaderCircle,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ColorPicker } from '../components/ColorPicker';
import { PlanCard } from '../components/PlanCard';
import {
  platformAdminApi,
  type PlanInput,
  type PlatformAdminData,
} from '../../controllers/platform-admin.controller';
import { DEFAULT_PLAN_COLOR, normalizeHex, planTheme } from '../../utils/plan-theme';
import { describeLimits, usdPrice } from '../../utils/plan-format';
import { getFormError } from '../../controllers/form-error.controller';
import styles from './PlatformAdmin.module.css';

type Row = Record<string, unknown>;

const text = (value: unknown, fallback = '') =>
  value === null || value === undefined || value === '' ? fallback : String(value);
const num = (value: unknown) => Number(value) || 0;
const limitsOf = (plan: Row) =>
  (typeof plan.limits === 'string' ? JSON.parse(plan.limits) : (plan.limits ?? {})) as Record<
    string,
    number
  >;
// Código estable a partir del nombre: "Plan Ganadero Plus" → PLAN_GANADERO_PLUS.
const codeFromName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .join('_')
    .slice(0, 60);

const blankPlan: PlanInput = {
  code: '',
  name: '',
  description: '',
  monthlyPrice: 5,
  annualPrice: 50,
  currency: 'USD',
  trialDays: 20,
  recommended: false,
  cardColor: DEFAULT_PLAN_COLOR,
  cardMetallic: false,
  limits: { MEMBERS: 3, RANCHES: 1, ANIMALS: 200, AI_QUERIES: 20 },
};

const limitFields = [
  ['MEMBERS', 'Colaboradores'],
  ['RANCHES', 'Ranchos'],
  ['ANIMALS', 'Animales'],
  ['AI_QUERIES', 'Consultas IA al mes'],
] as const;

export function AdminPlans({
  data,
  reload,
  notify,
}: {
  data: PlatformAdminData;
  reload: () => void;
  notify: (message: string, kind?: 'error' | 'success') => void;
}) {
  const [editing, setEditing] = useState<{
    id?: number;
    input: PlanInput;
    autoCode: boolean;
  } | null>(null);
  const [confirming, setConfirming] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const fromPlan = (plan: Row, duplicate = false): PlanInput => {
    const limits = limitsOf(plan);
    const theme = planTheme(
      plan.cardColor as string | null,
      plan.cardMetallic == null ? null : Boolean(plan.cardMetallic),
      text(plan.code),
    );
    return {
      code: duplicate ? `${text(plan.code)}_COPIA` : text(plan.code),
      name: duplicate ? `${text(plan.name)} (copia)` : text(plan.name),
      description: text(plan.description),
      monthlyPrice: num(plan.monthlyPrice),
      annualPrice: num(plan.annualPrice),
      currency: 'USD',
      trialDays: num(plan.trialDays),
      recommended: Boolean(plan.recommended),
      cardColor: normalizeHex(text(plan.cardColor)) ?? theme.stops[1] ?? DEFAULT_PLAN_COLOR,
      cardMetallic: theme.metallic,
      limits: {
        MEMBERS: num(limits.MEMBERS),
        RANCHES: num(limits.RANCHES),
        ANIMALS: num(limits.ANIMALS),
        AI_QUERIES: num(limits.AI_QUERIES),
      },
    };
  };

  const update = (patch: Partial<PlanInput>) =>
    setEditing((current) => {
      if (!current) return current;
      const input = { ...current.input, ...patch };
      // Mientras el código no se edite a mano, sigue al nombre del plan.
      if (patch.name !== undefined && current.autoCode) input.code = codeFromName(patch.name);
      return { ...current, input, autoCode: patch.code !== undefined ? false : current.autoCode };
    });
  const setLimit = (key: keyof PlanInput['limits'], value: number) =>
    editing && update({ limits: { ...editing.input.limits, [key]: value } });

  const run = async (action: () => Promise<{ message: string }>) => {
    try {
      notify((await action()).message);
      reload();
      return true;
    } catch (error) {
      notify(getFormError(error), 'error');
      return false;
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    if (await run(() => platformAdminApi.savePlan(editing.input, editing.id))) setEditing(null);
    setSaving(false);
  };

  const preview = editing?.input;

  return (
    <>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={() => setEditing({ input: blankPlan, autoCode: true })}
        >
          <Plus />
          Crear plan
        </button>
      </div>

      <div className={styles.planCards}>
        {data.plans.map((plan, index) => {
          const archived = text(plan.status) !== 'ACTIVE';
          return (
            <div
              key={text(plan.id)}
              className={styles.planCardWrap}
              data-archived={archived || undefined}
            >
              <PlanCard
                index={index}
                code={text(plan.code)}
                name={text(plan.name)}
                description={text(plan.description)}
                color={plan.cardColor as string | null}
                metallic={plan.cardMetallic == null ? null : Boolean(plan.cardMetallic)}
                badge={archived ? 'Archivado' : plan.recommended ? 'Recomendado' : undefined}
                price={usdPrice(plan.monthlyPrice)}
                priceNote={`por mes · ${usdPrice(plan.annualPrice)} al año · ${num(plan.trialDays)} días de prueba`}
                features={describeLimits(plan.limits)}
              >
                <div className={styles.planCardActions}>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ id: num(plan.id), input: fromPlan(plan), autoCode: false })
                    }
                  >
                    <Pencil size={16} />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ input: fromPlan(plan, true), autoCode: false })}
                  >
                    <Copy size={16} />
                    Duplicar
                  </button>
                  {archived ? (
                    <button
                      type="button"
                      onClick={() => void run(() => platformAdminApi.restorePlan(num(plan.id)))}
                    >
                      <RotateCcw size={16} />
                      Publicar
                    </button>
                  ) : (
                    <button type="button" onClick={() => setConfirming(plan)}>
                      <Trash2 size={16} />
                      Eliminar
                    </button>
                  )}
                </div>
              </PlanCard>
            </div>
          );
        })}
      </div>

      {editing && preview && (
        <div
          role="presentation"
          className={styles.backdrop}
          onMouseDown={() => !saving && setEditing(null)}
        >
          <section
            className={`${styles.modal} ${styles.planModal}`}
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-editor-title"
          >
            <header>
              <h2 id="plan-editor-title">{editing.id ? 'Editar plan' : 'Crear plan'}</h2>
              <button type="button" onClick={() => setEditing(null)} aria-label="Cerrar">
                <X />
              </button>
            </header>
            <form onSubmit={submit} className={styles.planEditor}>
              <div className={styles.planEditorFields}>
                <fieldset className={styles.formGrid}>
                  <legend>Datos del plan</legend>
                  <label>
                    Nombre
                    <input
                      required
                      minLength={2}
                      maxLength={100}
                      value={preview.name}
                      onChange={(event) => update({ name: event.target.value })}
                    />
                  </label>
                  <label>
                    Código
                    <input
                      required
                      pattern="[A-Za-z0-9_]{2,60}"
                      title="Letras, números y guion bajo"
                      value={preview.code}
                      onChange={(event) => update({ code: event.target.value.toUpperCase() })}
                    />
                  </label>
                  <label className={styles.full}>
                    Descripción
                    <textarea
                      maxLength={2000}
                      value={preview.description}
                      onChange={(event) => update({ description: event.target.value })}
                    />
                  </label>
                  <label>
                    Precio mensual (USD)
                    <input
                      required
                      type="number"
                      min="0.5"
                      step="0.01"
                      value={preview.monthlyPrice}
                      onChange={(event) => update({ monthlyPrice: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    Precio anual (USD)
                    <input
                      required
                      type="number"
                      min="0.5"
                      step="0.01"
                      value={preview.annualPrice}
                      onChange={(event) => update({ annualPrice: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    Días de prueba gratis
                    <input
                      required
                      type="number"
                      min="0"
                      max="365"
                      value={preview.trialDays}
                      onChange={(event) => update({ trialDays: Number(event.target.value) })}
                    />
                  </label>
                  <label className={styles.checkRow}>
                    <input
                      type="checkbox"
                      checked={preview.recommended}
                      onChange={(event) => update({ recommended: event.target.checked })}
                    />
                    Marcar como recomendado
                  </label>
                </fieldset>

                <fieldset className={styles.formGrid}>
                  <legend>Límites · usa -1 para "sin límite"</legend>
                  {limitFields.map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        required
                        type="number"
                        min="-1"
                        value={preview.limits[key]}
                        onChange={(event) => setLimit(key, Number(event.target.value))}
                      />
                    </label>
                  ))}
                </fieldset>

                <fieldset className={styles.appearance}>
                  <legend>
                    <Palette size={16} aria-hidden />
                    Color de la tarjeta
                  </legend>
                  <ColorPicker
                    value={preview.cardColor}
                    onChange={(cardColor) => update({ cardColor })}
                  />
                  <label
                    className={styles.styleToggle}
                    htmlFor="plan-card-metallic"
                    aria-label="Tarjeta animada metálica"
                  >
                    <input
                      id="plan-card-metallic"
                      type="checkbox"
                      checked={preview.cardMetallic}
                      onChange={(event) => update({ cardMetallic: event.target.checked })}
                    />
                    <span>
                      <strong>
                        <Sparkles size={15} aria-hidden />
                        Tarjeta animada metálica
                      </strong>
                      <small>
                        Degradado con brillo que recorre la tarjeta en diagonal, como oro o platino.
                        Sin marcar, la tarjeta es normal, de un solo tono.
                      </small>
                    </span>
                  </label>
                </fieldset>
              </div>

              <aside className={styles.planPreviewPane} aria-label="Vista previa de la tarjeta">
                <p className={styles.previewLabel}>
                  <Eye size={15} aria-hidden />
                  Vista previa
                </p>
                <PlanCard
                  // La clave reinicia la animación de entrada al cambiar el estilo.
                  key={String(preview.cardMetallic)}
                  code={preview.code}
                  name={preview.name || 'Nombre del plan'}
                  description={preview.description || 'Descripción del plan para tus clientes.'}
                  color={preview.cardColor}
                  metallic={preview.cardMetallic}
                  badge={preview.recommended ? 'Más popular' : undefined}
                  highlighted={preview.recommended}
                  price={usdPrice(preview.monthlyPrice)}
                  priceNote={
                    preview.trialDays > 0
                      ? `por mes · ${preview.trialDays} días de prueba gratis`
                      : 'USD por mes'
                  }
                  features={describeLimits(preview.limits)}
                >
                  <button type="button" tabIndex={-1}>
                    {preview.trialDays > 0
                      ? `Probar ${preview.trialDays} días gratis`
                      : `Adquirir ${preview.name || 'plan'}`}
                  </button>
                </PlanCard>
                <p className={styles.previewHint}>
                  Así se verá en la página de planes, en la web y en la app de los clientes.
                </p>
              </aside>

              <footer>
                <button type="button" onClick={() => setEditing(null)}>
                  Cancelar
                </button>
                <button type="submit" className={styles.primary} disabled={saving}>
                  {saving ? <LoaderCircle className={styles.spin} /> : <CheckCircle2 />}
                  {editing.id ? 'Guardar cambios' : 'Crear plan'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {confirming && (
        <div
          role="presentation"
          className={styles.backdrop}
          onMouseDown={() => setConfirming(null)}
        >
          <section
            className={`${styles.modal} ${styles.confirmModal}`}
            onMouseDown={(event) => event.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="plan-delete-title"
          >
            <header>
              <h2 id="plan-delete-title">¿Eliminar el plan {text(confirming.name)}?</h2>
              <button type="button" onClick={() => setConfirming(null)} aria-label="Cerrar">
                <X />
              </button>
            </header>
            <p className={styles.confirmText}>
              Dejará de mostrarse en la página de planes y en la app. Si alguna organización lo
              contrató, se archivará para conservar su historial de pagos.
            </p>
            <footer className={styles.confirmFooter}>
              <button type="button" onClick={() => setConfirming(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className={styles.dangerSolid}
                onClick={async () => {
                  const plan = confirming;
                  setConfirming(null);
                  await run(() => platformAdminApi.archivePlan(num(plan.id)));
                }}
              >
                <Trash2 size={16} />
                Eliminar plan
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
