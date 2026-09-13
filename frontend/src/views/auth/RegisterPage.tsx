import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { countries, type CountryCode } from '../../models/commerce.model';
import type { RegisterUserInput } from '../../models/auth.model';
import styles from './Auth.module.css';
import { AuthShell } from './AuthShell';

export function RegisterPage() {
  const navigate = useNavigate();
  const [countryCode, setCountryCode] = useState<CountryCode>('BO');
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
        Plan {selectedPlan}. Serás el propietario administrador de tu primer rancho.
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
        <label className={styles.field}>
          País
          <select
            value={countryCode}
            onChange={(event) => setCountryCode(event.target.value as CountryCode)}
          >
            {countries.map((item) => (
              <option key={item.code} value={item.code}>
                {item.flag} {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Número de teléfono
          <div className={styles.phoneInput}>
            <span>
              {country.flag} {country.dialCode}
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
        <button className={styles.button}>Continuar al pago</button>
      </form>
      <p>
        <Link className={styles.link} to="/planes">
          Volver a los planes
        </Link>
      </p>
    </AuthShell>
  );
}
