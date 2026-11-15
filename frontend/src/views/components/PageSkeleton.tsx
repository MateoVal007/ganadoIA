import styles from './PageSkeleton.module.css';

// Esqueleto de carga con la forma del contenido (métricas, gráfico y tabla),
// para que la página no salte cuando llegan los datos.
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.skeleton} role="status" aria-live="polite">
      <span className={styles.srOnly}>{label}</span>
      <div className={styles.metrics} aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div className={styles.block} key={item}>
            <i className={styles.lineShort} />
            <i className={styles.value} />
          </div>
        ))}
      </div>
      <div className={`${styles.block} ${styles.panel}`} aria-hidden="true">
        <i className={styles.lineMedium} />
        <i className={styles.lineShort} />
        <i className={styles.chart} />
      </div>
      <div className={`${styles.block} ${styles.panel}`} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((row) => (
          <i className={styles.row} key={row} />
        ))}
      </div>
    </div>
  );
}
