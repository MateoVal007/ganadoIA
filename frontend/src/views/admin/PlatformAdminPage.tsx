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
  LoaderCircle,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import {
  platformAdminApi,
  type PlanInput,
  type PlatformAdminData,
} from '../../controllers/platform-admin.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../auth/form-error';
import { FeedbackToast } from '../../components/FeedbackToast';
import { ThemeToggle } from '../../components/ThemeToggle';
import { ProfileSettings } from '../../components/ProfileSettings';
import styles from './PlatformAdmin.module.css';
import logoMark from '../../assets/brand/logo-mark.png';
import { useMobileNav } from '../../hooks/useMobileNav';
import { PageSkeleton } from '../../components/PageSkeleton';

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
const parseLimits = (plan: Record<string, unknown>) =>
  (typeof plan.limits === 'string' ? JSON.parse(plan.limits) : (plan.limits ?? {})) as Record<
    string,
    number
  >;

function Dashboard({ data }: { data: PlatformAdminData }) {
  const active = data.subscriptions.filter((s) =>
    ['ACTIVE', 'TRIAL'].includes(text(s.status)),
  ).length;
  const trials = data.subscriptions.filter((s) => s.status === 'TRIAL').length;
  const income = data.payments
    .filter((p) => p.status === 'APPROVED')
    .reduce((sum, p) => sum + num(p.amount), 0);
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
          <strong>{money(income)}</strong>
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
                  tabIndex={0}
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
      ['Propietario', 'Correo', 'Organización', 'Plan', 'Ranchos', 'Animales', 'Colaboradores'],
      ...clients.map((c) => [
        text(c.owner),
        text(c.email),
        text(c.organization),
        text(c.plan),
        text(c.ranches),
        text(c.animals),
        `${text(c.membersUsed)}/${text(c.memberLimit)}`,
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
        <button onClick={exportCsv}>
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
            </Card>
          );
        })}
      </div>
    </>
  );
}
const blankPlan: PlanInput = {
  code: '',
  name: '',
  description: '',
  monthlyPrice: 0,
  annualPrice: 0,
  currency: 'USD',
  trialDays: 10,
  recommended: false,
  limits: { MEMBERS: 3, RANCHES: 1, ANIMALS: 200, AI_QUERIES: 20 },
};
function Plans({
  data,
  reload,
  notify,
}: {
  data: PlatformAdminData;
  reload: () => void;
  notify: (m: string, k?: 'error' | 'success') => void;
}) {
  const [editing, setEditing] = useState<{ id?: number; input: PlanInput } | null>(null),
    [saving, setSaving] = useState(false);
  const fromPlan = (p: Record<string, unknown>, duplicate = false): PlanInput => {
    const l = parseLimits(p);
    return {
      code: duplicate ? `${text(p.code)}_COPIA` : text(p.code),
      name: duplicate ? `${text(p.name)} (copia)` : text(p.name),
      description: text(p.description, ''),
      monthlyPrice: num(p.monthlyPrice),
      annualPrice: num(p.annualPrice),
      currency: 'USD',
      trialDays: num(p.trialDays),
      recommended: Boolean(p.recommended),
      limits: {
        MEMBERS: num(l.MEMBERS),
        RANCHES: num(l.RANCHES),
        ANIMALS: num(l.ANIMALS),
        AI_QUERIES: num(l.AI_QUERIES),
      },
    };
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const r = await platformAdminApi.savePlan(editing.input, editing.id);
      notify(r.message);
      setEditing(null);
      reload();
    } catch (err) {
      notify(getFormError(err), 'error');
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <div className={styles.actions}>
        <button className={styles.primary} onClick={() => setEditing({ input: blankPlan })}>
          <Plus />
          Crear plan
        </button>
      </div>
      <div className={styles.planGrid}>
        {data.plans.map((p) => {
          const l = parseLimits(p);
          return (
            <Card key={text(p.id)}>
              <div className={styles.planHeading}>
                <h2>{text(p.name)}</h2>
                <Status>{text(p.status)}</Status>
              </div>
              <p>{text(p.description)}</p>
              <div className={styles.prices}>
                <span>
                  Mensual <b>{money(p.monthlyPrice, text(p.currency))}</b>
                </span>
                <span>
                  Anual <b>{money(p.annualPrice, text(p.currency))}</b>
                </span>
              </div>
              <ul>
                <li>{l.MEMBERS < 0 ? 'Colaboradores ilimitados' : `${l.MEMBERS} colaboradores`}</li>
                <li>{l.RANCHES < 0 ? 'Ranchos ilimitados' : `${l.RANCHES} ranchos`}</li>
                <li>{l.ANIMALS < 0 ? 'Animales ilimitados' : `${l.ANIMALS} animales`}</li>
                <li>
                  {l.AI_QUERIES < 0 ? 'Chat IA ilimitado' : `${l.AI_QUERIES} consultas IA/mes`}
                </li>
              </ul>
              <div className={styles.cardActions}>
                <button onClick={() => setEditing({ id: num(p.id), input: fromPlan(p) })}>
                  <Pencil />
                  Editar
                </button>
                <button onClick={() => setEditing({ input: fromPlan(p, true) })}>Duplicar</button>
                <button
                  className={styles.danger}
                  onClick={async () => {
                    try {
                      const r = await platformAdminApi.archivePlan(num(p.id));
                      notify(r.message);
                      reload();
                    } catch (e) {
                      notify(getFormError(e), 'error');
                    }
                  }}
                >
                  Archivar
                </button>
              </div>
            </Card>
          );
        })}
      </div>
      {editing && (
        <div className={styles.backdrop} onMouseDown={() => !saving && setEditing(null)}>
          <section className={styles.modal} onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <h2>{editing.id ? 'Editar plan' : 'Crear plan'}</h2>
              <button onClick={() => setEditing(null)}>
                <X />
              </button>
            </header>
            <form onSubmit={submit}>
              <div className={styles.formGrid}>
                {[
                  ['code', 'Código'],
                  ['name', 'Nombre'],
                  ['monthlyPrice', 'Precio mensual'],
                  ['annualPrice', 'Precio anual'],
                  ['trialDays', 'Días de prueba'],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      required
                      type={key.includes('Price') || key === 'trialDays' ? 'number' : 'text'}
                      value={String(editing.input[key as keyof PlanInput])}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          input: {
                            ...editing.input,
                            [key]:
                              key.includes('Price') || key === 'trialDays'
                                ? Number(e.target.value)
                                : e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Moneda base
                  <input value="USD" readOnly aria-readonly="true" />
                </label>
                <label className={styles.full}>
                  Descripción
                  <textarea
                    value={editing.input.description}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        input: { ...editing.input, description: e.target.value },
                      })
                    }
                  />
                </label>
                {Object.entries(editing.input.limits).map(([key, value]) => (
                  <label key={key}>
                    {
                      (
                        {
                          MEMBERS: 'Colaboradores',
                          RANCHES: 'Ranchos',
                          ANIMALS: 'Animales',
                          AI_QUERIES: 'Consultas IA',
                        } as Record<string, string>
                      )[key]
                    }
                    <input
                      type="number"
                      min="-1"
                      required
                      value={value}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          input: {
                            ...editing.input,
                            limits: { ...editing.input.limits, [key]: Number(e.target.value) },
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <footer>
                <button type="button" onClick={() => setEditing(null)}>
                  Cancelar
                </button>
                <button className={styles.primary} disabled={saving}>
                  {saving ? <LoaderCircle className={styles.spin} /> : <CheckCircle2 />}Guardar
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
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
        <button className={styles.primary} onClick={() => setOpen(true)}>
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
              <button onClick={() => setOpen(false)} aria-label="Cerrar">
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
                <button className={styles.primary} disabled={saving}>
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
      {mobileNav.open && (
        <div className={styles.navBackdrop} onClick={mobileNav.close} aria-hidden="true" />
      )}
      <aside className={styles.sidebar} id="app-sidebar" data-open={mobileNav.open || undefined}>
        <div className={styles.brand}>
          <img src={logoMark} alt="" width={36} height={36} />
          GanadoIA
        </div>
        <nav>
          {navigation.map(({ id, label, Icon }) => (
            <button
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
          <b>{user.firstName[0]}</b>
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
              onClick={() => {
                persistentSession.clear();
                navigate('/login');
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
            <Plans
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
