import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Download,
  HeartPulse,
  MapPinned,
  Smartphone,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import hero from '../../assets/cattle-hero.jpg';
import logoMark from '../../assets/brand/logo-mark.png';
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

const benefits = [
  'Historial completo del ganado',
  'Reportes y estadísticas actualizadas',
  'Roles y permisos por colaborador',
  'Soporte integrado',
];

const androidApkUrl =
  import.meta.env.VITE_ANDROID_APK_URL?.trim() ||
  'https://github.com/CB-PROYECTO-SISTEMAS-2026/PR3A-Sistema-de-Registro-de-Ganado-GSILVA/releases/download/apk-latest/ganadoia.apk';

export function HomePage() {
  return (
    <main className={styles.page}>
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Link className={styles.brand} to="/" aria-label="GanadoIA, inicio">
            <img src={logoMark} alt="" width={40} height={40} />
            <span>GanadoIA</span>
          </Link>
          <nav aria-label="Secciones">
            <a href="#servicios">Servicios</a>
            <a href="#beneficios">Beneficios</a>
            <a href="#aplicacion">Aplicación móvil</a>
            <Link to="/planes">Planes</Link>
          </nav>
          <div className={styles.navActions}>
            <Link className={styles.login} to="/login">
              Ingresar
            </Link>
            <Link className={styles.primary} to="/planes">
              Probar 20 días gratis <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1>Tu rancho, organizado y bajo control.</h1>
          <p>
            Administra ganado, sanidad, alimentación, inventario y finanzas con información clara
            para tomar mejores decisiones.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.primary} to="/planes">
              Probar 20 días gratis <ArrowRight aria-hidden="true" />
            </Link>
            <Link className={styles.secondary} to="/login">
              Ya tengo una cuenta
            </Link>
            <a className={styles.download} href={androidApkUrl} download>
              <Download aria-hidden="true" /> Descargar APK
            </a>
          </div>
          <ul className={styles.trust}>
            <li>
              <CheckCircle2 aria-hidden="true" /> Sin tarjeta para comenzar
            </li>
            <li>
              <CheckCircle2 aria-hidden="true" /> Información centralizada
            </li>
          </ul>
        </div>
        <figure className={styles.heroVisual}>
          <img
            src={hero}
            width={1200}
            height={896}
            alt="Vaca Holstein con caravana en la oreja pastando en un potrero"
          />
          <figcaption className={styles.floating}>
            <span className={styles.floatingIcon}>
              <HeartPulse aria-hidden="true" />
            </span>
            <span>
              <b>Sanidad al día</b>
              <small>Alertas y tratamientos centralizados</small>
            </span>
          </figcaption>
        </figure>
      </section>

      <section className={styles.services} id="servicios">
        <div className={styles.sectionHeading}>
          <h2>Herramientas para cada área del rancho</h2>
          <p>
            Una plataforma diseñada para propietarios, socios, veterinarios y colaboradores de
            campo.
          </p>
        </div>
        <ol className={styles.serviceList}>
          {services.map(([Icon, title, copy]) => (
            <li key={title}>
              <span className={styles.serviceIcon}>
                <Icon aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.benefits} id="beneficios">
        <div className={styles.benefitsCopy}>
          <h2>Menos tareas dispersas. Más visibilidad.</h2>
          <p>
            Convierte los registros diarios del rancho en información útil, accesible según el rol
            de cada integrante.
          </p>
        </div>
        <ul>
          {benefits.map((benefit) => (
            <li key={benefit}>
              <CheckCircle2 aria-hidden="true" /> {benefit}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.mobileApp} id="aplicacion">
        <span className={styles.mobileIcon} aria-hidden="true">
          <Smartphone />
        </span>
        <div>
          <h2>Lleva GanadoIA al campo</h2>
          <p>
            Instala la aplicación en Android, consulta la información guardada y registra trabajo
            aun cuando estés sin conexión. Al recuperar internet, podrás sincronizar los cambios.
          </p>
        </div>
        <a className={styles.apkButton} href={androidApkUrl} download>
          <Download aria-hidden="true" /> Descargar APK para Android
        </a>
      </section>

      <section className={styles.cta}>
        <div>
          <h2>Digitaliza tu operación ganadera</h2>
          <p>Elige cualquier plan, pruébalo gratis durante 20 días y paga solo si te convence.</p>
        </div>
        <Link className={styles.ctaButton} to="/planes">
          Ver planes <ArrowRight aria-hidden="true" />
        </Link>
      </section>

      <footer className={styles.footer}>
        <strong>GanadoIA</strong>
        <span>Gestión ganadera clara, segura e inteligente.</span>
      </footer>
    </main>
  );
}
