import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  HeartPulse,
  MapPinned,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import hero from '../../assets/cattle-hero.jpg';
import styles from './HomePage.module.css';

const services = [
  [
    HeartPulse,
    'Salud veterinaria',
    'Vacunaciones, tratamientos y alertas sanitarias organizadas por animal.',
  ],
  [
    BarChart3,
    'Decisiones con datos',
    'Finanzas, pesajes e indicadores del rancho en paneles fáciles de interpretar.',
  ],
  [
    MapPinned,
    'Operación centralizada',
    'Control de ranchos, zonas, inventario, alimentación y movimientos en un solo lugar.',
  ],
  [
    Bot,
    'Asistente ganadero IA',
    'Consulta la información registrada y obtén respuestas útiles para tu operación.',
  ],
] as const;

export function HomePage() {
  return (
    <main className={styles.page}>
      <header className={styles.nav}>
        <Link className={styles.brand} to="/">
          <b>G</b>
          <span>GanadoIA</span>
        </Link>
        <nav>
          <a href="#servicios">Servicios</a>
          <a href="#beneficios">Beneficios</a>
          <Link to="/planes">Planes</Link>
        </nav>
        <div className={styles.navActions}>
          <Link className={styles.login} to="/login">
            Ingresar
          </Link>
          <Link className={styles.primary} to="/planes">
            Comenzar gratis <ArrowRight />
          </Link>
        </div>
      </header>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>
            <ShieldCheck /> Gestión ganadera inteligente
          </span>
          <h1>Tu rancho, organizado y bajo control.</h1>
          <p>
            Administra ganado, sanidad, alimentación, inventario y finanzas con información clara
            para tomar mejores decisiones.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.primary} to="/planes">
              Probar 10 días gratis <ArrowRight />
            </Link>
            <Link className={styles.secondary} to="/login">
              Ya tengo una cuenta
            </Link>
          </div>
          <div className={styles.trust}>
            <span>
              <CheckCircle2 /> Sin tarjeta para comenzar
            </span>
            <span>
              <CheckCircle2 /> Información centralizada
            </span>
          </div>
        </div>
        <div className={styles.heroVisual}>
          <img src={hero} alt="Ganado administrado con GanadoIA" />
          <div className={styles.floating}>
            <HeartPulse />
            <span>
              <b>Sanidad al día</b>
              <small>Alertas y tratamientos centralizados</small>
            </span>
          </div>
        </div>
      </section>
      <section className={styles.services} id="servicios">
        <div className={styles.sectionHeading}>
          <span>Todo en un mismo lugar</span>
          <h2>Herramientas para cada área del rancho</h2>
          <p>
            Una plataforma diseñada para propietarios, socios, veterinarios y colaboradores de
            campo.
          </p>
        </div>
        <div className={styles.serviceGrid}>
          {services.map(([Icon, title, copy]) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.benefits} id="beneficios">
        <div>
          <span>Operación conectada</span>
          <h2>Menos tareas dispersas. Más visibilidad.</h2>
          <p>
            Convierte los registros diarios del rancho en información útil, accesible según el rol
            de cada integrante.
          </p>
        </div>
        <ul>
          <li>
            <CheckCircle2 /> Historial completo del ganado
          </li>
          <li>
            <CheckCircle2 /> Reportes y estadísticas actualizadas
          </li>
          <li>
            <CheckCircle2 /> Roles y permisos por colaborador
          </li>
          <li>
            <CheckCircle2 /> Soporte integrado
          </li>
        </ul>
      </section>
      <section className={styles.cta}>
        <div>
          <span>Empieza hoy</span>
          <h2>Digitaliza tu operación ganadera</h2>
          <p>Configura tu primer rancho y prueba las herramientas durante 10 días.</p>
        </div>
        <Link className={styles.primary} to="/planes">
          Ver planes <ArrowRight />
        </Link>
      </section>
      <footer>
        <strong>GanadoIA</strong>
        <span>Gestión ganadera clara, segura e inteligente.</span>
      </footer>
    </main>
  );
}
