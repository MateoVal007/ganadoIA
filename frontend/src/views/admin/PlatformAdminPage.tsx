import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import {
  platformAdminApi,
  type PlatformAdminData,
} from '../../controllers/platform-admin.controller';
import { authApi } from '../../controllers/auth.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../../controllers/form-error.controller';
import { FeedbackToast } from '../components/FeedbackToast';
import { ThemeToggle } from '../components/ThemeToggle';
import { ProfileSettings } from '../components/ProfileSettings';
import styles from './PlatformAdmin.module.css';
import { AdminPlans } from './AdminPlans';
import logoMark from '../../assets/brand/logo-mark.png';
import { useMobileNav } from '../../hooks/useMobileNav';
import { MobileNavBackdrop } from '../components/MobileNavBackdrop';
import { PageSkeleton } from '../components/PageSkeleton';

type Section =
  'dashboard' | 'clientes' | 'planes' | 'suscripciones' | 'pagos' | 'soporte' | 'perfil';
const navigation: Array<{ id: Section; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Panel principal', Icon: LayoutDashboard },
  { id: 'clientes', label: 'Clientes', Icon: Users },
  { id: 'planes', label: 'Planes', Icon: FileText },
  { id: 'suscripciones', label: 'Suscripciones', Icon: CreditCard },
  { id: 'pagos', label: 'Pagos', Icon: WalletCards },
  { id: 'soporte', label: 'Soporte', Icon: Headphones },
  { id: 'perfil', label: 'Mi perfil', Icon: Settings },
];
const empty: PlatformAdminData = {
  clients: [],
  plans: [],
  subscriptions: [],
  payments: [],
  tickets: [],
  supportAgents: [],
};
const text = (value: unknown, fallback = '—') =>
  value === null || value === undefined || value === '' ? fallback : String(value);
const num = (value: unknown) => Number(value ?? 0);
const formatDate = (value: unknown) =>
  value
    ? new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' }).format(new Date(String(value)))
    : '—';
const money = (value: unknown, currency = 'MXN') =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency }).format(num(value));
function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`${styles.card} ${className}`}>{children}</section>;
}
function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={headers.length} className={styles.emptyCell}>
                Sin registros
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Status({ children }: { children: ReactNode }) {
  const raw = text(children);
  const labels: Record<string, string> = {
    ACTIVE: 'Activo',
    INACTIVE: 'Inactivo',
    SUSPENDED: 'Suspendido',
    TRIAL: 'Prueba',
    PENDING: 'Pendiente',
    PAYMENT_PENDING: 'Pago pendiente',
    APPROVED: 'Aprobado',
    REJECTED: 'Rechazado',
    FAILED: 'Fallido',
    EXPIRED: 'Vencido',
    CANCELLED: 'Cancelado',
    ARCHIVED: 'Archivado',
    NEW: 'Nuevo',
    IN_REVIEW: 'En revisión',
    WAITING_RESPONSE: 'Esperando respuesta',
    RESOLVED: 'Resuelto',
    CLOSED: 'Cerrado',
  };
  const key = raw.trim().toUpperCase();
  return (
    <span className={styles.badge} data-status={key}>
      {labels[key] ?? raw}
    </span>
  );
}
const translatedAdminText = (value: unknown) => {
  const raw = text(value);
  const labels: Record<string, string> = {
    LOW: 'Baja',
    MEDIUM: 'Media',
    HIGH: 'Alta',
    CRITICAL: 'Crítica',
    MONTHLY: 'Mensual',
    ANNUAL: 'Anual',
    CARD: 'Tarjeta',
    TRANSFER: 'Transferencia',
  };
  return labels[raw.trim().toUpperCase()] ?? raw;
};

function Dashboard({ data }: { data: PlatformAdminData }) {
  const active = data.subscriptions.filter((s) =>
    ['ACTIVE', 'TRIAL'].includes(text(s.status)),
  ).length;
  const trials = data.subscriptions.filter((s) => s.status === 'TRIAL').length;
  const income = data.payments
    .filter((p) => p.status === 'APPROVED')
    .reduce((sum, p) => sum + num(p.amountUsd), 0);
  return (
    <>
      <div className={styles.metrics}>
        <Card>
          <Users />
          <small>TOTAL CLIENTES</small>
          <strong>{data.clients.length}</strong>
        </Card>
        <Card>
          <CreditCard />
          <small>SUSCRIPCIONES ACTIVAS</small>
          <strong>{active}</strong>
        </Card>
        <Card>
          <BarChart3 />
          <small>PRUEBAS GRATUITAS</small>
          <strong>{trials}</strong>
        </Card>
        <Card>
          <WalletCards />
          <small>INGRESOS APROBADOS</small>
          <strong>{money(income, 'USD')}</strong>
        </Card>
      </div>
      <div className={styles.twoColumns}>
        <Card>
          <h2>Últimos clientes</h2>
          {data.clients.slice(0, 5).map((c) => (
            <div className={styles.listRow} key={text(c.organizationId)}>
              <div>
                <strong>{text(c.owner)}</strong>
                <span>
                  {text(c.organization)} · {text(c.country)}
                </span>
              </div>
              <Status>{text(c.subscriptionStatus)}</Status>
            </div>
          ))}
        </Card>
        <Card>
          <h2>Distribución por plan</h2>
          <p className={styles.chartCaption}>
            {data.clients.length} cliente(s) en {data.plans.length} plan(es)
          </p>
          <ul className={styles.barChart}>
            {data.plans.map((p, index) => {
              const count = data.clients.filter((c) => c.planCode === p.code).length;
              const share = data.clients.length ? (count / data.clients.length) * 100 : 0;
              const peak = Math.max(
                1,
                ...data.plans.map(
                  (plan) => data.clients.filter((c) => c.planCode === plan.code).length,
                ),
              );
              return (
                <li
                  key={text(p.id)}
                  aria-label={`${text(p.name)}: ${count} cliente(s), ${share.toFixed(0)}%`}
                  style={{ '--delay': `${index * 70}ms` } as CSSProperties}
                >
                  <span className={styles.barLabel}>{text(p.name)}</span>
                  <span className={styles.barTrack}>
                    <i style={{ width: `${(count / peak) * 100}%` }} />
                  </span>
                  <span className={styles.barValue}>
                    <b>{count}</b>
                    <small>{share.toFixed(0)}%</small>
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
function Clients({ data }: { data: PlatformAdminData }) {
  const [query, setQuery] = useState('');
  const clients = useMemo(
    () =>
      data.clients.filter((c) =>
        [c.owner, c.organization, c.email].some((v) =>
          text(v, '').toLowerCase().includes(query.toLowerCase()),
        ),
      ),
    [data.clients, query],
  );
  const exportCsv = () => {
    const rows = [
      [
        'Propietario',
        'Correo',
        'Organización',
        'País',
        'Plan',
        'Ranchos',
        'Animales',
        'Colaboradores',
        'Ingresos (USD)',
        'Gastos (USD)',
        'Ganancia (USD)',
      ],
      ...clients.map((c) => [
        text(c.owner),
        text(c.email),
        text(c.organization),
        text(c.country),
        text(c.plan),
        text(c.ranches),
        text(c.animals),
        `${text(c.membersUsed)}/${text(c.memberLimit)}`,
        num(c.incomeUsd).toFixed(2),
        num(c.expenseUsd).toFixed(2),
        num(c.profitUsd).toFixed(2),
      ]),
    ];
    const blob = new Blob(
      [rows.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(',')).join('\n')],
      { type: 'text/csv;charset=utf-8' },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'clientes-ganadoia.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por propietario, organización o correo"
          />
        </label>
        <button type="button" onClick={exportCsv}>
          <Download />
          Exportar
        </button>
      </div>
      <div className={styles.clientGrid}>
        {clients.map((c) => {
          const limit = num(c.memberLimit),
            used = num(c.membersUsed),
            pct = limit < 0 ? 100 : limit ? Math.min(100, (used / limit) * 100) : 0;
          return (
            <Card key={text(c.organizationId)}>
              <div className={styles.clientHeading}>
                <span className={styles.clientAvatar}>
                  {c.profileImageData ? (
                    <img src={text(c.profileImageData)} alt="" />
                  ) : (
                    text(c.owner).slice(0, 1)
                  )}
                </span>
                <div>
                  <h2>{text(c.owner)}</h2>
                  <span>{text(c.email)}</span>
                </div>
                <Status>{text(c.subscriptionStatus)}</Status>
              </div>
              <h3>{text(c.organization)}</h3>
              <div className={styles.clientStats}>
                <span>
                  <b>{text(c.ranches)}</b> ranchos
                </span>
                <span>
                  <b>{text(c.animals)}</b> animales
                </span>
                <span>
                  <b>{used}</b> colaboradores
                </span>
              </div>
              <div className={styles.usage}>
                <div>
                  <span>Uso de colaboradores · {text(c.plan)}</span>
                  <b>
                    {used}/{limit < 0 ? '∞' : limit}
                  </b>
                </div>
                <div
                  className={styles.track}
                  data-level={
                    limit > 0
                      ? used >= limit
                        ? 'full'
                        : pct >= 85
                          ? 'high'
                          : undefined
                      : undefined
                  }
                >
                  <i style={{ width: `${pct}%` }} />
                </div>
              </div>
              {/* Las ganancias se registran en la moneda local del rancho; aquí se muestran en USD. */}
              <div className={styles.clientEarnings}>
                <div>
                  <span>Ganancia del propietario</span>
                  <b data-negative={num(c.profitUsd) < 0 || undefined}>
                    {money(c.profitUsd, 'USD')}
                  </b>
                </div>
                <small>
                  Ingresos {money(c.incomeUsd, 'USD')} · Gastos {money(c.expenseUsd, 'USD')} ·
                  convertido desde {text(c.localCurrency, 'moneda local')} (referencial)
                </small>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
function Records({ section, data }: { section: Section; data: PlatformAdminData }) {
  if (section === 'suscripciones')
    return (
      <Card className={styles.tableCard}>
        <Table
          headers={['CLIENTE', 'ORGANIZACIÓN', 'PLAN', 'INICIO', 'VENCIMIENTO', 'ESTADO']}
          rows={data.subscriptions.map((s) => [
            text(s.owner),
            text(s.organization),
            text(s.plan),
            formatDate(s.startDate),
            formatDate(s.endDate),
            <Status>{text(s.status)}</Status>,
          ])}
        />
      </Card>
    );
  if (section === 'pagos')
    return (
      <>
        <div className={styles.metrics}>
          <Card>
            <WalletCards />
            <small>TOTAL APROBADO</small>
            <strong>
              {money(
                data.payments
                  .filter((p) => p.status === 'APPROVED')
                  .reduce((a, p) => a + num(p.amountUsd), 0),
                'USD',
              )}
            </strong>
          </Card>
          <Card>
            <CheckCircle2 />
            <small>APROBADOS</small>
            <strong>{data.payments.filter((p) => p.status === 'APPROVED').length}</strong>
          </Card>
        </div>
        <Card className={styles.tableCard}>
          <Table
            headers={['TRANSACCIÓN', 'CLIENTE', 'PLAN', 'FECHA', 'MÉTODO', 'MONTO', 'ESTADO']}
            rows={data.payments.map((p) => [
              text(p.transactionId),
              text(p.owner),
              text(p.plan),
              formatDate(p.paymentDate),
              translatedAdminText(p.provider),
              money(p.amountUsd, 'USD'),
              <Status>{text(p.status)}</Status>,
            ])}
          />
        </Card>
      </>
    );
  return (
    <Card className={styles.tableCard}>
      <Table
        headers={['CASO', 'CLIENTE', 'ORGANIZACIÓN', 'ASUNTO', 'PRIORIDAD', 'ESTADO', 'FECHA']}
        rows={data.tickets.map((t) => [
          text(t.ticketNumber),
          text(t.owner),
          text(t.organization),
          text(t.subject),
          translatedAdminText(t.priority),
          <Status>{text(t.status)}</Status>,
          formatDate(t.createdAt),
        ])}
      />
    </Card>
  );
}
function SupportAgents({
  data,
  reload,
  notify,
}: {
  data: PlatformAdminData;
  reload: () => void;
  notify: (message: string, kind?: 'success' | 'error') => void;
}) {
  const [open, setOpen] = useState(false),
    [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      d = new FormData(form);
    setSaving(true);
    try {
      const r = await platformAdminApi.createSupportAgent({
        firstName: text(d.get('firstName'), ''),
        lastName: text(d.get('lastName'), ''),
        email: text(d.get('email'), ''),
        password: text(d.get('password'), ''),
      });
      notify(r.message);
      setOpen(false);
      form.reset();
      reload();
    } catch (e) {
      notify(getFormError(e), 'error');
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => setOpen(true)}>
          <Plus />
          Crear cuenta de soporte
        </button>
      </div>
      <Card className={styles.tableCard}>
        <Table
          headers={['AGENTE', 'CORREO', 'ESTADO', 'CASOS ACTIVOS']}
          rows={data.supportAgents.map((a) => [
            text(a.name),
            text(a.email),
            <Status>{a.active ? 'Activo' : 'Inactivo'}</Status>,
            text(a.activeCases),
          ])}
        />
      </Card>
      {open && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <header>
              <h2>Nueva cuenta de soporte</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar">
                <X />
              </button>
            </header>
            <form className={styles.formGrid} onSubmit={submit}>
              <label>
                Nombre
                <input name="firstName" minLength={2} required />
              </label>
              <label>
                Apellido
                <input name="lastName" minLength={2} required />
              </label>
              <label className={styles.fullField}>
                Correo
                <input name="email" type="email" required />
              </label>
              <label className={styles.fullField}>
                Contraseña temporal
                <input name="password" type="password" minLength={8} required />
              </label>
              <footer>
                <button type="button" onClick={() => setOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className={styles.primary} disabled={saving}>
                  {saving ? 'Creando…' : 'Crear agente'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
export function PlatformAdminPage() {
  const { section = 'dashboard' } = useParams(),
    active = (navigation.some((n) => n.id === section) ? section : 'dashboard') as Section,
    navigate = useNavigate(),
    [user, setUser] = useState(() => persistentSession.user()),
    [data, setData] = useState(empty),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  const mobileNav = useMobileNav();
  const load = () => {
    setLoading(true);
    platformAdminApi
      .data()
      .then(setData)
      .catch((e) => setToast({ message: getFormError(e), kind: 'error' }))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  if (!user || !persistentSession.token()) return <Navigate to="/login" replace />;
  if (user.role !== 'PLATFORM_ADMIN') return <Navigate to="/propietario/dashboard" replace />;
  const titles: Record<Section, [string, string]> = {
    dashboard: ['Panel administrativo', 'Visión general de la plataforma GanadoIA'],
    clientes: ['Gestión de clientes', `${data.clients.length} propietarios registrados`],
    planes: ['Gestión de planes', 'Crea y administra los planes comerciales'],
    suscripciones: ['Suscripciones', 'Estado de las suscripciones de clientes'],
    pagos: ['Pagos', 'Historial de pagos simulados de la plataforma'],
    soporte: ['Soporte', 'Solicitudes enviadas por clientes'],
    perfil: ['Configuración del perfil', 'Administra tus datos personales y preferencias'],
  };
  return (
    <div className={styles.shell}>
      {toast && <FeedbackToast notice={toast} onClose={() => setToast(null)} />}
      <MobileNavBackdrop
        open={mobileNav.open}
        onClose={mobileNav.close}
        className={styles.navBackdrop}
      />
      <aside className={styles.sidebar} id="app-sidebar" data-open={mobileNav.open || undefined}>
        <div className={styles.brand}>
          <img src={logoMark} alt="" width={36} height={36} />
          GanadoIA
        </div>
        <nav>
          {navigation.map(({ id, label, Icon }) => (
            <button
              type="button"
              key={id}
              className={active === id ? styles.active : ''}
              onClick={() => navigate(`/admin/${id}`)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        <div className={styles.profile}>
          <b>
            {user.profileImageData ? (
              <img src={user.profileImageData} alt="Foto de perfil" />
            ) : (
              user.firstName[0]
            )}
          </b>
          <div>
            <strong>
              {user.firstName} {user.lastName}
            </strong>
            <span>Administrador de plataforma</span>
          </div>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.menuButton}
            aria-label={mobileNav.open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileNav.open}
            aria-controls="app-sidebar"
            onClick={mobileNav.toggle}
          >
            {mobileNav.open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <strong>Panel Administrador de Plataforma</strong>
          <div>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => {
                authApi.logout();
                navigate('/');
              }}
            >
              <LogOut />
              Salir
            </button>
          </div>
        </header>
        <main>
          <header className={styles.heading}>
            <h1>{titles[active][0]}</h1>
            <p>{titles[active][1]}</p>
          </header>
          {loading ? (
            <PageSkeleton label="Cargando información…" />
          ) : active === 'dashboard' ? (
            <Dashboard data={data} />
          ) : active === 'clientes' ? (
            <Clients data={data} />
          ) : active === 'planes' ? (
            <AdminPlans
              data={data}
              reload={load}
              notify={(message, kind = 'success') => setToast({ message, kind })}
            />
          ) : active === 'perfil' ? (
            <ProfileSettings user={user} notify={setToast} onUpdated={setUser} />
          ) : active === 'soporte' ? (
            <SupportAgents
              data={data}
              reload={load}
              notify={(message, kind = 'success') => setToast({ message, kind })}
            />
          ) : (
            <Records section={active} data={data} />
          )}
        </main>
      </div>
    </div>
  );
}
