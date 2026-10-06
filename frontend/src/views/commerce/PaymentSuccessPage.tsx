import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import styles from './Commerce.module.css';

export function PaymentSuccessPage() {
  const [complete, setComplete] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setComplete(true), 1400);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <main className={`${styles.page} ${styles.success}`}>
      <section className={styles.card}>
        {complete ? (
          <>
            <div className={styles.check}>
              <Check aria-hidden="true" />
            </div>
            <h1>¡Pago completado!</h1>
            <p>
              Tu prueba gratuita está activa. Enviamos a tu correo la contraseña temporal y el
              código de verificación.
            </p>
            <Link className={`${styles.button} ${styles.primary}`} to="/login">
              Continuar al inicio de sesión
            </Link>
          </>
        ) : (
          <>
            <div className={styles.spinner} />
            <h1>Procesando pago simulado…</h1>
            <p>No cierres esta pantalla.</p>
          </>
        )}
      </section>
    </main>
  );
}
