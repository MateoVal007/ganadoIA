import { useEffect } from 'react';
import { Check, X, XCircle } from 'lucide-react';
import styles from './FeedbackToast.module.css';

export type FeedbackNotice = { kind: 'success' | 'error'; message: string };

export function FeedbackToast({
  notice,
  onClose,
}: {
  notice: FeedbackNotice;
  onClose: () => void;
}) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, onClose]);

  const success = notice.kind === 'success';
  return (
    <div className={styles.backdrop} role="presentation">
      <section
        className={`${styles.toast} ${success ? '' : styles.error}`}
        role="alert"
        aria-live="assertive"
      >
        <button
          className={styles.close}
          type="button"
          onClick={onClose}
          aria-label="Cerrar mensaje"
        >
          <X />
        </button>
        <span className={styles.iconRing} aria-hidden="true">
          {success ? <Check /> : <XCircle />}
        </span>
        <strong className={styles.title}>
          {success ? 'Operación completada' : 'No se pudo completar'}
        </strong>
        <p className={styles.message}>{notice.message}</p>
      </section>
    </div>
  );
}
