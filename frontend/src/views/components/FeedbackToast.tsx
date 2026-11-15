import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import styles from './FeedbackToast.module.css';

export type FeedbackNotice = { kind: 'success' | 'error'; message: string };

const DURATION = 5000;
const EXIT_MS = 220;

export function FeedbackToast({
  notice,
  onClose,
}: {
  notice: FeedbackNotice;
  onClose: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(DURATION);
  const close = useCallback(() => setLeaving(true), []);

  // Un aviso nuevo reinicia el tiempo y cancela una salida en curso.
  useEffect(() => {
    remaining.current = DURATION;
    setLeaving(false);
  }, [notice]);

  // El temporizador se pausa con el puntero encima o con la pestaña oculta.
  useEffect(() => {
    if (paused || leaving) return;
    const started = Date.now();
    const timeout = window.setTimeout(close, remaining.current);
    return () => {
      window.clearTimeout(timeout);
      remaining.current = Math.max(800, remaining.current - (Date.now() - started));
    };
  }, [paused, leaving, close, notice]);

  useEffect(() => {
    if (!leaving) return;
    const timeout = window.setTimeout(onClose, EXIT_MS);
    return () => window.clearTimeout(timeout);
  }, [leaving, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    const onVisibility = () => setPaused(document.hidden);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [close]);

  const success = notice.kind === 'success';
  return (
    <div className={styles.backdrop} role="presentation">
      <section
        className={`${styles.toast} ${success ? styles.success : styles.error}`}
        data-leaving={leaving || undefined}
        data-paused={paused || undefined}
        role={success ? 'status' : 'alert'}
        aria-live={success ? 'polite' : 'assertive'}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
      >
        <button className={styles.close} type="button" onClick={close} aria-label="Cerrar mensaje">
          <X />
        </button>
        <span className={styles.icon} aria-hidden="true">
          <svg viewBox="0 0 52 52">
            <circle className={styles.ring} cx="26" cy="26" r="23" pathLength={1} />
            {success ? (
              <path className={styles.mark} d="M15 27 l7.5 7.5 L37 19" pathLength={1} />
            ) : (
              <>
                <path className={styles.mark} d="M18 18 L34 34" pathLength={1} />
                <path
                  className={`${styles.mark} ${styles.markLate}`}
                  d="M34 18 L18 34"
                  pathLength={1}
                />
              </>
            )}
          </svg>
        </span>
        <strong className={styles.title}>
          {success ? 'Operación completada' : 'No se pudo completar'}
        </strong>
        <p className={styles.message}>{notice.message}</p>
        <span className={styles.progress} key={notice.message} aria-hidden="true" />
      </section>
    </div>
  );
}
