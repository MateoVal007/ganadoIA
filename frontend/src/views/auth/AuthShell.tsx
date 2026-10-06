import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Auth.module.css';

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <section className={styles.panel}>
        <Link className={styles.brand} to="/">
          GanadoIA
        </Link>
        {children}
      </section>
      <aside className={styles.hero}>
        <div className={styles.heroContent}>
          <h2>Tu rancho, bajo control.</h2>
          <p>Gestiona ganado, equipos y salud veterinaria desde una plataforma segura.</p>
        </div>
      </aside>
    </main>
  );
}
