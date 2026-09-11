import { Sprout } from 'lucide-react';
import styles from './HomePage.module.css';

export function HomePage() {
  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="page-title">
        <Sprout aria-hidden="true" size={40} />
        <p className={styles.eyebrow}>Estructura inicial</p>
        <h1 id="page-title">GanadoIA</h1>
        <p>
          El entorno base está listo. Las interfaces definitivas se construirán a partir de las
          capturas de Figma.
        </p>
      </section>
    </main>
  );
}
