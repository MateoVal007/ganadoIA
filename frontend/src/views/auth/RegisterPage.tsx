import { useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { countries, type CountryCode } from '../../models/commerce.model';
import type { RegisterUserInput } from '../../models/auth.model';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';

export function RegisterPage() {
  const navigate = useNavigate();
  const [countryCode, setCountryCode] = useState<CountryCode>('BO');
  const [countryOpen, setCountryOpen] = useState(false);
  const selectedPlan = sessionStorage.getItem('selectedPlan');
  if (!selectedPlan) return <Navigate to="/planes" replace />;
  const country = countries.find((item) => item.code === countryCode)!;

  function continueToPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input: RegisterUserInput = {
      firstName: String(data.get('firstName')).trim(),
      lastName: String(data.get('lastName')).trim(),
      email: String(data.get('email')).trim(),
      phone: `${country.dialCode}${String(data.get('phone')).replace(/\D/g, '')}`,
      country: country.name,
    };
    sessionStorage.setItem('pendingRegistration', JSON.stringify(input));
    navigate('/pago');
  }

  return (
    <AuthShell>
      <h1>Crear cuenta</h1>
      <p className={styles.subtitle}>
        Plan {sessionStorage.getItem('selectedPlanName') ?? selectedPlan} · 20 días de prueba
        gratis. Serás el propietario administrador de tu primer rancho.
      </p>
      <form className={styles.form} onSubmit={continueToPayment}>
        <div className={styles.row}>
          <label className={styles.field}>
            Nombre
            <input name="firstName" minLength={2} maxLength={100} required />
          </label>
          <label className={styles.field}>
            Apellido
            <input name="lastName" minLength={2} maxLength={100} required />
          </label>
        </div>
        <label className={styles.field}>
          Correo
          <input name="email" type="email" required />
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
              name="phone"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{6,14}"
              placeholder="Número telefónico"
              required
            />
          </div>
        </label>
        <button className={styles.button}>Continuar</button>
      </form>
      <p>
        <Link className={styles.link} to="/planes">
          Volver a los planes
        </Link>
      </p>
    </AuthShell>
  );
}
