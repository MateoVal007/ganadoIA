import { datetimeLocal, todayLocal, num } from '../../utils/owner-format';
import {
  Pencil,
  Scale,
  Syringe,
  HeartPulse,
  Beef,
  Package,
  UserPlus,
  Warehouse,
  Plus,
  X,
  Search,
  LoaderCircle,
  Save,
} from 'lucide-react';
import type React from 'react';
import { useState, useId, useRef, type FormEvent } from 'react';
import { ownerDashboardApi } from '../../controllers/owner-dashboard.controller';
import { getFormFieldErrors, getFormError } from '../../controllers/form-error.controller';
import styles from './OwnerDashboard.module.css';
import { setInputValue } from '../../utils/text-input';

const defaultFieldValue = (field: ActionField) =>
  field.value ??
  (field.required && field.type === 'datetime-local'
    ? datetimeLocal(new Date())
    : field.required && field.type === 'date'
      ? todayLocal()
      : undefined);

export type ActionField = {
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

export function RoleAction({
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
          .filter((field) => issues[field.name])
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
          type="button"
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
        <div
          role="presentation"
          className={styles.modalBackdrop}
          onMouseDown={() => !saving && setOpen(false)}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header>
              <h2>{title}</h2>
              <button
                type="button"
                aria-label="Cerrar"
                disabled={saving}
                onClick={() => setOpen(false)}
              >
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
                    : error
                      ? { 'aria-invalid': true, 'aria-describedby': errorId }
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
                <button type="submit" className={styles.primary} disabled={saving}>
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
