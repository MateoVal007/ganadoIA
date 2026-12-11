import { registrationFlow } from '../../models/registration-flow.model';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { FeedbackToast, type FeedbackNotice } from '../components/FeedbackToast';
import { authApi } from '../../controllers/auth.controller';
import { countries, type CountryCode } from '../../models/commerce.model';
import type { RegisterUserInput } from '../../models/auth.model';
import {
  cleanName,
  phoneDigits,
  validateEmail,
  validatePersonName,
  validatePhone,
  suggestEmail,
} from '../../utils/register-validation';
import { tidySpaces } from '../../utils/text-input';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';
import { getFormError } from '../../controllers/form-error.controller';

type FieldName = 'firstName' | 'lastName' | 'email' | 'phone';
type Values = Record<FieldName, string>;

const emptyValues: Values = { firstName: '', lastName: '', email: '', phone: '' };

function validate(values: Values, country: CountryCode): Values {
  return {
    firstName: validatePersonName(values.firstName, 'El nombre'),
    lastName: validatePersonName(values.lastName, 'El apellido'),
    email: validateEmail(values.email),
    phone: validatePhone(values.phone, country),
  };
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [countryCode, setCountryCode] = useState<CountryCode>('BO');
  const [countryOpen, setCountryOpen] = useState(false);
  const [values, setValues] = useState<Values>(emptyValues);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  // Si el usuario viene desde "Planes" ya eligió uno; si viene desde "Regístrate" aún no.
  const selectedPlan = registrationFlow.planCode();
  const finishRegistration = useCallback(() => navigate('/login', { replace: true }), [navigate]);
  const country = countries.find((item) => item.code === countryCode)!;
  const errors = validate(values, countryCode);
  // Un campo muestra su error solo después de que el usuario salió de él o intentó enviar.
  const visibleError = (field: FieldName) => (touched[field] ? errors[field] : '');

  const change = (field: FieldName, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));
  const touch = (field: FieldName) => setTouched((current) => ({ ...current, [field]: true }));

  const fieldProps = (field: FieldName) => ({
    name: field,
    value: values[field],
    onBlur: () => {
      setValues((current) => ({ ...current, [field]: current[field].trim() }));
      touch(field);
    },
    'aria-invalid': Boolean(visibleError(field)),
    'aria-describedby': visibleError(field) ? `${field}-error` : undefined,
  });
  const errorText = (field: FieldName) =>
    visibleError(field) ? (
      <span id={`${field}-error`} className={styles.fieldError} role="alert">
        {visibleError(field)}
      </span>
    ) : null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setTouched({ firstName: true, lastName: true, email: true, phone: true });
    const firstInvalid = (Object.keys(errors) as FieldName[]).find((field) => errors[field]);
    if (firstInvalid) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    const input: RegisterUserInput = {
      firstName: cleanName(values.firstName),
      lastName: cleanName(values.lastName),
      email: values.email.trim().toLowerCase(),
      phone: `${country.dialCode}${values.phone.replace(/\D/g, '')}`,
      country: country.name,
    };
    if (selectedPlan) {
      registrationFlow.saveRegistration(input);
      navigate('/pago');
      return;
    }
    // Sin plan elegido se crea la cuenta directamente; la prueba usa el plan Básico por defecto
    // y luego puede cambiarse desde la sección de suscripción.
    submitting.current = true;
    setLoading(true);
    setNotice(null);
    try {
      const result = await authApi.register(input);
      setNotice({
        kind: 'success',
        message: result.message || 'Cuenta creada. Revisa tu correo para obtener tus credenciales.',
      });
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <h1>Crear cuenta</h1>
      <p className={styles.subtitle}>
        {selectedPlan
          ? `Plan ${registrationFlow.planName() ?? selectedPlan} · 20 días de prueba gratis.`
          : '20 días de prueba gratis, sin tarjeta.'}{' '}
        Serás el propietario administrador de tu primer rancho.
      </p>
      <form className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.row}>
          <label className={styles.field}>
            Nombre
            <input
              {...fieldProps('firstName')}
              autoComplete="given-name"
              maxLength={50}
              onChange={(event) =>
                change('firstName', tidySpaces(event.target.value.replace(/\d/g, '')))
              }
            />
            {errorText('firstName')}
          </label>
          <label className={styles.field}>
            Apellido
            <input
              {...fieldProps('lastName')}
              autoComplete="family-name"
              maxLength={50}
              onChange={(event) =>
                change('lastName', tidySpaces(event.target.value.replace(/\d/g, '')))
              }
            />
            {errorText('lastName')}
          </label>
        </div>
        <label className={styles.field}>
          Correo
          <input
            {...fieldProps('email')}
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={191}
            placeholder="nombre@gmail.com"
            onChange={(event) => change('email', event.target.value.replace(/\s/g, ''))}
          />
          {errorText('email')}
          {visibleError('email') && suggestEmail(values.email) && (
            <button
              type="button"
              className={styles.suggestion}
              onClick={() => change('email', suggestEmail(values.email))}
            >
              Usar {suggestEmail(values.email)}
            </button>
          )}
        </label>
        <div className={styles.field}>
          <span>País</span>
          <div className={styles.countrySelect}>
            <button
              type="button"
              className={styles.countryTrigger}
              aria-haspopup="listbox"
              aria-expanded={countryOpen}
              onClick={() => setCountryOpen((open) => !open)}
            >
              <span className={styles.flag} data-country={country.code} aria-hidden="true" />
              <span>{country.name}</span>
              <ChevronDown className={styles.chevron} size={19} aria-hidden="true" />
            </button>
            {countryOpen && (
              <div className={styles.countryOptions} role="listbox" aria-label="País">
                {countries.map((item) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={item.code === countryCode}
                    key={item.code}
                    onClick={() => {
                      setCountryCode(item.code);
                      setCountryOpen(false);
                      // El largo del número cambia por país; recorta lo que ya no cabe.
                      change('phone', values.phone.slice(0, phoneDigits[item.code]));
                    }}
                  >
                    <span className={styles.flag} data-country={item.code} aria-hidden="true" />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <label className={styles.field}>
          Número de teléfono
          <div className={styles.phoneInput}>
            <span>
              <span className={styles.flag} data-country={country.code} aria-hidden="true" />
              {country.dialCode}
            </span>
            <input
              {...fieldProps('phone')}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={phoneDigits[countryCode]}
              placeholder={`${phoneDigits[countryCode]} dígitos`}
              onChange={(event) =>
                change(
                  'phone',
                  event.target.value.replace(/\D/g, '').slice(0, phoneDigits[countryCode]),
                )
              }
            />
          </div>
          {errorText('phone')}
        </label>
        <button
          type="submit"
          className={styles.button}
          disabled={loading || notice?.kind === 'success'}
        >
          {selectedPlan ? 'Continuar' : loading ? 'Creando tu cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p>
        {selectedPlan ? (
          <Link className={styles.link} to="/planes">
            Volver a los planes
          </Link>
        ) : (
          <>
            ¿Ya tienes una cuenta?{' '}
            <Link className={styles.link} to="/login">
              Inicia sesión
            </Link>
          </>
        )}
      </p>
      {notice && (
        <FeedbackToast
          notice={notice}
          onClose={notice.kind === 'success' ? finishRegistration : () => setNotice(null)}
        />
      )}
    </AuthShell>
  );
}
