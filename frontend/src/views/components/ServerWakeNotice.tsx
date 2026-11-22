import { useEffect, useState } from 'react';
import { SERVER_SLOW_EVENT } from '../../models/server-status.model';
import styles from './ServerWakeNotice.module.css';

/** Aviso cuando una petición tarda: normalmente es la API del plan gratis despertando. */
export function ServerWakeNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const update = (event: Event) => setSlow((event as CustomEvent<boolean>).detail);
    window.addEventListener(SERVER_SLOW_EVENT, update);
    return () => window.removeEventListener(SERVER_SLOW_EVENT, update);
  }, []);
  if (!slow) return null;
  return (
    <div className={styles.notice} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      El servidor se está iniciando, espera unos segundos…
    </div>
  );
}
