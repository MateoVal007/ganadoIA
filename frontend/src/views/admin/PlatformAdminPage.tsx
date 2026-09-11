import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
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
  Pencil,
  Plus,
  Search,
  Users,
  WalletCards,
  X,
  XCircle,
} from 'lucide-react';
import {
  platformAdminApi,
  type PlanInput,
  type PlatformAdminData,
} from '../../controllers/platform-admin.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../auth/form-error';
import styles from './PlatformAdmin.module.css';

type Section = 'dashboard' | 'clientes' | 'planes' | 'suscripciones' | 'pagos' | 'soporte';
const navigation: Array<{ id: Section; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'clientes', label: 'Clientes', Icon: Users },
  { id: 'planes', label: 'Planes', Icon: FileText },
  { id: 'suscripciones', label: 'Suscripciones', Icon: CreditCard },
  { id: 'pagos', label: 'Pagos', Icon: WalletCards },
  { id: 'soporte', label: 'Soporte', Icon: Headphones },
];
const empty: PlatformAdminData = {
  clients: [],
  plans: [],
  subscriptions: [],
  payments: [],
  tickets: [],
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
  return <span className={styles.badge}>{children}</span>;
}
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
          {data.plans.map((p) => {
            const count = data.clients.filter((c) => c.planCode === p.code).length;
            return (
              <div className={styles.progressRow} key={text(p.id)}>
                <div>
                  <span>{text(p.name)}</span>
                  <b>{count}</b>
                </div>
                <div className={styles.track}>
                  <i
                    style={{
                      width: `${data.clients.length ? (count / data.clients.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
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
                <div className={styles.track}>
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
  currency: 'MXN',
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
      currency: text(p.currency, 'MXN') as PlanInput['currency'],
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
                  Moneda
                  <select
                    value={editing.input.currency}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        input: {
                          ...editing.input,
                          currency: e.target.value as PlanInput['currency'],
                        },
                      })
                    }
                  >
                    <option>MXN</option>
                    <option>BOB</option>
                    <option>USD</option>
                    <option>ARS</option>
                  </select>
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
                  .reduce((a, p) => a + num(p.amount), 0),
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
              text(p.provider),
              money(p.amount, text(p.currency)),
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
          text(t.priority),
          <Status>{text(t.status)}</Status>,
          formatDate(t.createdAt),
        ])}
      />
    </Card>
  );
}
export function PlatformAdminPage() {
  const { section = 'dashboard' } = useParams(),
    active = (navigation.some((n) => n.id === section) ? section : 'dashboard') as Section,
    navigate = useNavigate(),
    user = useMemo(() => persistentSession.user(), []),
    [data, setData] = useState(empty),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  const load = () => {
    setLoading(true);
    platformAdminApi
      .data()
      .then(setData)
      .catch((e) => setToast({ message: getFormError(e), kind: 'error' }))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  if (!user || !persistentSession.token()) return <Navigate to="/login" replace />;
  if (user.role !== 'PLATFORM_ADMIN') return <Navigate to="/propietario/dashboard" replace />;
  const titles: Record<Section, [string, string]> = {
    dashboard: ['Dashboard administrativo', 'Visión general de la plataforma GanadoIA'],
    clientes: ['Gestión de clientes', `${data.clients.length} propietarios registrados`],
    planes: ['Gestión de planes', 'Crea y administra los planes comerciales'],
    suscripciones: ['Suscripciones', 'Estado de las suscripciones de clientes'],
    pagos: ['Pagos', 'Historial de pagos simulados de la plataforma'],
    soporte: ['Soporte', 'Solicitudes enviadas por clientes'],
  };
  return (
    <div className={styles.shell}>
      {toast && (
        <div className={`${styles.toast} ${toast.kind === 'error' ? styles.toastError : ''}`}>
          {toast.kind === 'error' ? <XCircle /> : <CheckCircle2 />}
          {toast.message}
        </div>
      )}
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <b>G</b>GanadoIA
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
          <strong>Panel Administrador de Plataforma</strong>
          <button
            onClick={() => {
              persistentSession.clear();
              navigate('/login');
            }}
          >
            <LogOut />
            Salir
          </button>
        </header>
        <main>
          <header className={styles.heading}>
            <h1>{titles[active][0]}</h1>
            <p>{titles[active][1]}</p>
          </header>
          {loading ? (
            <div className={styles.loading}>
              <LoaderCircle />
              Cargando información…
            </div>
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
          ) : (
            <Records section={active} data={data} />
          )}
        </main>
      </div>
    </div>
  );
}
