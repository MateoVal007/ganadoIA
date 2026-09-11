import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  Download,
  FileBarChart,
  HeartPulse,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Package,
  PawPrint,
  Scale,
  Search,
  Send,
  Stethoscope,
  Syringe,
  TrendingUp,
  UserPlus,
  Users,
  Warehouse,
  Wheat,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { ownerDashboardApi, type OwnerData } from '../../controllers/owner-dashboard.controller';
import { ownerNavigation, type OwnerSection } from '../../models/owner-dashboard.model';
import { persistentSession } from '../../models/session.model';
import styles from './OwnerDashboard.module.css';

const icons: Record<OwnerSection, LucideIcon> = {
  dashboard: LayoutDashboard,
  ganado: PawPrint,
  movimientos: Activity,
  pesajes: Scale,
  veterinaria: Stethoscope,
  alimentacion: Wheat,
  inventario: Warehouse,
  finanzas: DollarSign,
  reportes: FileBarChart,
  chat: Bot,
  notificaciones: Bell,
  colaboradores: Users,
  suscripcion: CreditCard,
};
const titles: Record<OwnerSection, [string, string]> = {
  dashboard: ['Dashboard', 'Resumen general de tu operación ganadera'],
  ganado: ['Gestión de Ganado', 'Animales registrados en el rancho activo'],
  movimientos: ['Movimientos y Ubicación', 'Historial de traslados entre zonas y ranchos'],
  pesajes: ['Control de Pesajes', 'Seguimiento de peso por animal'],
  veterinaria: ['Módulo Veterinario', 'Vacunas y tratamientos registrados'],
  alimentacion: ['Alimentación', 'Planes y registros de alimentación'],
  inventario: ['Inventario', 'Alimentos, medicamentos, vacunas e insumos'],
  finanzas: ['Finanzas', 'Ingresos, gastos y resultados por rancho'],
  reportes: ['Reportes', 'Información consolidada de los módulos'],
  chat: ['Chat de Consultas IA', 'Consulta los datos disponibles de tu rancho'],
  notificaciones: ['Notificaciones', 'Avisos importantes de tu rancho'],
  colaboradores: ['Colaboradores y Socios', 'Usuarios vinculados a tu organización'],
  suscripcion: ['Mi Suscripción', 'Plan activo y límites contratados'],
};
const empty: OwnerData = {
  context: null,
  animals: [],
  zones: [],
  weights: [],
  movements: [],
  treatments: [],
  vaccinations: [],
  inventory: [],
  finances: [],
  notifications: [],
  collaborators: [],
  subscription: null,
};
const text = (v: unknown, f = '—') => (v === null || v === undefined || v === '' ? f : String(v));
const num = (v: unknown) => Number(v ?? 0);
const date = (v: unknown) =>
  v ? new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' }).format(new Date(String(v))) : '—';
const money = (v: unknown, c = 'BOB') =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency: c }).format(num(v));
function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`${styles.card} ${className}`}>{children}</section>;
}
function Metric({
  label,
  value,
  Icon,
  note,
}: {
  label: string;
  value: string;
  Icon: LucideIcon;
  note?: string;
}) {
  return (
    <Card>
      <Icon className={styles.metricIcon} />
      <small>{label}</small>
      <strong className={styles.metricValue}>{value}</strong>
      {note && <span className={styles.muted}>{note}</span>}
    </Card>
  );
}
function Metrics({ children }: { children: ReactNode }) {
  return <div className={styles.metrics}>{children}</div>;
}
function Empty({ label }: { label: string }) {
  return (
    <div className={styles.empty}>
      <Boxes />
      <strong>Sin registros</strong>
      <span>{label}</span>
    </div>
  );
}
function Toolbar({ primary }: { primary: string }) {
  return (
    <div className={styles.actions}>
      <button>
        <Download size={17} />
        Exportar
      </button>
      <button className={styles.primary}>
        <UserPlus size={17} />
        {primary}
      </button>
    </div>
  );
}
function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (!rows.length)
    return <Empty label="Este módulo todavía no tiene información en la base de datos." />;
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
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Status({ children }: { children: ReactNode }) {
  return <span className={styles.badge}>{children}</span>;
}
function Dashboard({ data }: { data: OwnerData }) {
  const unread = data.notifications.filter((n) => !n.isRead).length,
    active = data.treatments.filter((t) => t.status === 'ACTIVE').length;
  return (
    <>
      <div className={styles.trial}>
        <CheckCircle2 />
        <span>
          <strong>Datos en vivo:</strong> este panel se alimenta directamente desde MySQL.
        </span>
      </div>
      <Metrics>
        <Metric label="TOTAL ANIMALES" value={String(data.animals.length)} Icon={PawPrint} />
        <Metric label="EN TRATAMIENTO" value={String(active)} Icon={HeartPulse} />
        <Metric label="ZONAS ACTIVAS" value={String(data.zones.length)} Icon={Building2} />
        <Metric label="ALERTAS SIN LEER" value={String(unread)} Icon={Bell} />
      </Metrics>
      <div className={styles.twoColumns}>
        <Card>
          <h2>Animales recientes</h2>
          <Table
            headers={['ARETE', 'RAZA', 'PESO', 'ZONA']}
            rows={data.animals
              .slice(0, 5)
              .map((a) => [text(a.code), text(a.breed), `${text(a.weight, '0')} kg`, text(a.zone)])}
          />
        </Card>
        <Card>
          <h2>Alertas recientes</h2>
          {data.notifications.length ? (
            data.notifications.slice(0, 5).map((n) => (
              <div className={styles.alert} key={text(n.id)}>
                <Bell size={17} />
                <div>
                  <strong>{text(n.title)}</strong>
                  <span>{text(n.body)}</span>
                </div>
              </div>
            ))
          ) : (
            <Empty label="No existen alertas registradas." />
          )}
        </Card>
      </div>
    </>
  );
}
function Ganado({ data }: { data: OwnerData }) {
  const [q, setQ] = useState('');
  const list = data.animals.filter((a) =>
    Object.values(a).join(' ').toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <Toolbar primary="Registrar animal" />
      <Card>
        <div className={styles.filters}>
          <div className={styles.search}>
            <Search />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por arete, nombre, raza o zona"
            />
          </div>
        </div>
      </Card>
      <Card className={styles.tableCard}>
        <Table
          headers={['ARETE', 'NOMBRE', 'SEXO', 'RAZA', 'PESO', 'ZONA', 'ESTADO']}
          rows={list.map((a) => [
            text(a.code),
            text(a.name),
            a.sex === 'MALE' ? 'Macho' : 'Hembra',
            text(a.breed),
            `${text(a.weight, '0')} kg`,
            text(a.zone),
            <Status>{text(a.healthStatus)}</Status>,
          ])}
        />
      </Card>
    </>
  );
}
function Movimientos({ data }: { data: OwnerData }) {
  return (
    <>
      <Toolbar primary="Registrar movimiento" />
      <Metrics>
        <Metric label="MOVIMIENTOS" value={String(data.movements.length)} Icon={Activity} />
        <Metric label="ANIMALES" value={String(data.animals.length)} Icon={PawPrint} />
        <Metric label="ZONAS" value={String(data.zones.length)} Icon={Building2} />
      </Metrics>
      <Card>
        <h2>Ocupación de zonas</h2>
        <div className={styles.zoneGrid}>
          {data.zones.map((z) => {
            const cap = num(z.capacity),
              occ = num(z.occupancy);
            return (
              <div className={styles.zone} key={text(z.id)}>
                <strong>{text(z.name)}</strong>
                <b>
                  {occ}/{cap || '—'}
                </b>
                <div className={styles.track}>
                  <i style={{ width: `${cap ? Math.min(100, (occ / cap) * 100) : 0}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        {!data.zones.length && <Empty label="No hay zonas registradas." />}
      </Card>
      <Card className={styles.tableCard}>
        <h2>Historial</h2>
        <Table
          headers={['ANIMAL', 'ORIGEN', 'DESTINO', 'FECHA', 'MOTIVO']}
          rows={data.movements.map((m) => [
            text(m.code),
            text(m.origin),
            text(m.destination),
            date(m.movementDate),
            text(m.reason),
          ])}
        />
      </Card>
    </>
  );
}
function Pesajes({ data }: { data: OwnerData }) {
  const avg = data.weights.length
    ? data.weights.reduce((s, w) => s + num(w.weight), 0) / data.weights.length
    : 0;
  return (
    <>
      <Toolbar primary="Registrar pesaje" />
      <Metrics>
        <Metric label="PESAJES" value={String(data.weights.length)} Icon={Scale} />
        <Metric label="PESO PROMEDIO" value={`${avg.toFixed(1)} kg`} Icon={TrendingUp} />
      </Metrics>
      <Card className={styles.tableCard}>
        <h2>Historial de pesajes</h2>
        <Table
          headers={['ARETE', 'FECHA', 'PESO', 'MÉTODO', 'RESPONSABLE']}
          rows={data.weights.map((w) => [
            text(w.code),
            date(w.weighingDate),
            `${text(w.weight)} kg`,
            text(w.method),
            text(w.responsible),
          ])}
        />
      </Card>
    </>
  );
}
function Veterinaria({ data }: { data: OwnerData }) {
  return (
    <>
      <Toolbar primary="Registrar tratamiento" />
      <Metrics>
        <Metric label="TRATAMIENTOS" value={String(data.treatments.length)} Icon={HeartPulse} />
        <Metric label="VACUNACIONES" value={String(data.vaccinations.length)} Icon={Syringe} />
      </Metrics>
      <div className={styles.twoColumns}>
        <Card>
          <h2>Tratamientos</h2>
          <Table
            headers={['ANIMAL', 'TRATAMIENTO', 'INICIO', 'ESTADO']}
            rows={data.treatments.map((t) => [
              text(t.code),
              text(t.name),
              date(t.startDate),
              <Status>{text(t.status)}</Status>,
            ])}
          />
        </Card>
        <Card>
          <h2>Vacunas</h2>
          <Table
            headers={['ANIMAL', 'VACUNA', 'PRÓXIMA DOSIS']}
            rows={data.vaccinations.map((v) => [
              text(v.code),
              text(v.vaccine),
              date(v.nextDoseDate),
            ])}
          />
        </Card>
      </div>
    </>
  );
}
function Alimentacion() {
  return (
    <>
      <Toolbar primary="Registrar alimentación" />
      <Card>
        <Empty label="Las tablas de alimentación existen, pero todavía no tienen registros vinculados al rancho." />
      </Card>
    </>
  );
}
function Inventario({ data }: { data: OwnerData }) {
  const low = data.inventory.filter((i) => num(i.quantity) < num(i.minimumStock)).length;
  return (
    <>
      <Toolbar primary="Agregar producto" />
      <Metrics>
        <Metric label="PRODUCTOS" value={String(data.inventory.length)} Icon={Package} />
        <Metric label="BAJO STOCK" value={String(low)} Icon={AlertTriangle} />
      </Metrics>
      <Card className={styles.tableCard}>
        <Table
          headers={['CÓDIGO', 'PRODUCTO', 'CATEGORÍA', 'CANTIDAD', 'MÍNIMO', 'COSTO', 'ESTADO']}
          rows={data.inventory.map((i) => {
            const isLow = num(i.quantity) < num(i.minimumStock);
            return [
              text(i.code),
              text(i.name),
              text(i.category),
              `${text(i.quantity)} ${text(i.unit, '')}`,
              text(i.minimumStock),
              money(i.unitCost),
              <Status>{isLow ? 'Bajo stock' : 'Disponible'}</Status>,
            ];
          })}
        />
      </Card>
    </>
  );
}
function Finanzas({ data }: { data: OwnerData }) {
  const income = data.finances
      .filter((f) => f.type === 'INCOME')
      .reduce((s, f) => s + num(f.amount), 0),
    expense = data.finances
      .filter((f) => f.type === 'EXPENSE')
      .reduce((s, f) => s + num(f.amount), 0);
  return (
    <>
      <Toolbar primary="Registrar movimiento" />
      <Metrics>
        <Metric label="INGRESOS" value={money(income)} Icon={TrendingUp} />
        <Metric label="GASTOS" value={money(expense)} Icon={DollarSign} />
        <Metric label="RESULTADO NETO" value={money(income - expense)} Icon={Activity} />
      </Metrics>
      <Card className={styles.tableCard}>
        <Table
          headers={['FECHA', 'CATEGORÍA', 'TIPO', 'DESCRIPCIÓN', 'MONTO']}
          rows={data.finances.map((f) => [
            date(f.transactionDate),
            text(f.category),
            text(f.type),
            text(f.description),
            money(f.amount, text(f.currency, 'BOB')),
          ])}
        />
      </Card>
    </>
  );
}
const reportNames = [
  'Inventario de animales',
  'Control de peso',
  'Movimientos',
  'Vacunación',
  'Tratamientos',
  'Alimentación',
  'Finanzas',
  'Inventario',
];
function Reportes({ data }: { data: OwnerData }) {
  const counts = [
    data.animals.length,
    data.weights.length,
    data.movements.length,
    data.vaccinations.length,
    data.treatments.length,
    0,
    data.finances.length,
    data.inventory.length,
  ];
  return (
    <div className={styles.reportGrid}>
      {reportNames.map((name, i) => (
        <Card key={name}>
          <ClipboardList />
          <h2>{name}</h2>
          <p>{counts[i]} registro(s) disponibles</p>
          <button>
            <Download size={17} />
            Exportar
          </button>
        </Card>
      ))}
    </div>
  );
}
function Chat({ data }: { data: OwnerData }) {
  const [msgs, setMsgs] = useState<string[]>([]),
    [input, setInput] = useState('');
  const send = () => {
    if (!input.trim()) return;
    setMsgs([
      ...msgs,
      input,
      `La base registra ${data.animals.length} animales, ${data.zones.length} zonas y ${data.notifications.filter((n) => !n.isRead).length} alertas sin leer.`,
    ]);
    setInput('');
  };
  return (
    <Card className={styles.chat}>
      <div className={styles.messages}>
        {msgs.length ? (
          msgs.map((m, i) => (
            <div className={i % 2 ? styles.botMessage : styles.userMessage} key={i}>
              {m}
            </div>
          ))
        ) : (
          <Empty label="Pregunta por el resumen de los datos actuales del rancho." />
        )}
      </div>
      <div className={styles.chatInput}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Escribe una consulta"
        />
        <button className={styles.primary} onClick={send}>
          <Send size={18} />
          Enviar
        </button>
      </div>
    </Card>
  );
}
function Notificaciones({ data, onRead }: { data: OwnerData; onRead: () => void }) {
  return (
    <>
      <div className={styles.actions}>
        <button onClick={onRead}>
          <CheckCircle2 size={17} />
          Marcar todas como leídas
        </button>
      </div>
      {data.notifications.length ? (
        data.notifications.map((n) => (
          <Card className={n.isRead ? styles.read : ''} key={text(n.id)}>
            <div className={styles.notification}>
              <Bell />
              <div>
                <strong>{text(n.title)}</strong>
                <span>{text(n.body)}</span>
              </div>
              {!n.isRead && <Status>Nueva</Status>}
            </div>
          </Card>
        ))
      ) : (
        <Card>
          <Empty label="No tienes notificaciones." />
        </Card>
      )}
    </>
  );
}
function Colaboradores({ data }: { data: OwnerData }) {
  return (
    <>
      <Toolbar primary="Invitar colaborador" />
      <Card className={styles.tableCard}>
        <Table
          headers={['USUARIO', 'CORREO', 'ROL', 'ESTADO', 'ÚLTIMA ACTUALIZACIÓN']}
          rows={data.collaborators.map((c) => [
            text(c.name),
            text(c.email),
            text(c.role),
            <Status>{text(c.status)}</Status>,
            date(c.lastAccess),
          ])}
        />
      </Card>
    </>
  );
}
function Suscripcion({ data, plans }: { data: OwnerData; plans: Array<Record<string, unknown>> }) {
  const s = data.subscription;
  return (
    <>
      {s ? (
        <Metrics>
          <Metric label="PLAN ACTUAL" value={text(s.plan)} Icon={CreditCard} />
          <Metric label="ESTADO" value={text(s.status)} Icon={CheckCircle2} />
          <Metric label="FECHA FINAL" value={date(s.endDate)} Icon={CalendarDays} />
        </Metrics>
      ) : (
        <Card>
          <Empty label="No existe una suscripción activa para la organización." />
        </Card>
      )}
      <h2>Planes disponibles</h2>
      <div className={styles.planGrid}>
        {plans.map((p) => (
          <Card key={text(p.id)}>
            <CreditCard />
            <h2>{text(p.name)}</h2>
            <strong className={styles.metricValue}>
              {money(p.price, text(p.currency, 'MXN'))}
            </strong>
            <p>{text(p.description)}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
export function OwnerDashboardPage() {
  const { section = 'dashboard' } = useParams(),
    navigate = useNavigate();
  const active = (
    ownerNavigation.some((n) => n.id === section) ? section : 'dashboard'
  ) as OwnerSection;
  const user = useMemo(() => persistentSession.user(), []);
  const [data, setData] = useState<OwnerData>(empty),
    [plans, setPlans] = useState<Array<Record<string, unknown>>>([]),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const load = () => {
    setLoading(true);
    Promise.all([ownerDashboardApi.data(), ownerDashboardApi.plans()])
      .then(([d, p]) => {
        setData(d);
        setPlans(p);
      })
      .catch(() =>
        setToast({ kind: 'error', message: 'No se pudieron recuperar los datos de la base.' }),
      )
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  if (!persistentSession.token() || !user) return <Navigate to="/login" replace />;
  const markRead = () =>
    ownerDashboardApi
      .markNotificationsRead()
      .then((r) => {
        setToast({ kind: 'success', message: r.message });
        load();
      })
      .catch(() =>
        setToast({ kind: 'error', message: 'No se pudieron actualizar las notificaciones.' }),
      );
  const views: Record<OwnerSection, ReactNode> = {
    dashboard: <Dashboard data={data} />,
    ganado: <Ganado data={data} />,
    movimientos: <Movimientos data={data} />,
    pesajes: <Pesajes data={data} />,
    veterinaria: <Veterinaria data={data} />,
    alimentacion: <Alimentacion />,
    inventario: <Inventario data={data} />,
    finanzas: <Finanzas data={data} />,
    reportes: <Reportes data={data} />,
    chat: <Chat data={data} />,
    notificaciones: <Notificaciones data={data} onRead={markRead} />,
    colaboradores: <Colaboradores data={data} />,
    suscripcion: <Suscripcion data={data} plans={plans} />,
  };
  const ranch = text(data.context?.ranchName, 'Mi Rancho');
  return (
    <div className={styles.shell}>
      {toast && (
        <div
          className={`${styles.toast} ${toast.kind === 'error' ? styles.toastError : styles.toastSuccess}`}
        >
          {toast.kind === 'error' ? <XCircle /> : <CheckCircle2 />}
          {toast.message}
        </div>
      )}
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <b>G</b>GanadoIA
        </div>
        <label>
          Rancho activo
          <select value={ranch} disabled>
            <option>{ranch}</option>
          </select>
        </label>
        <nav>
          {[...new Set(ownerNavigation.map((n) => n.group))].map((g) => (
            <div key={g}>
              <small>{g}</small>
              {ownerNavigation
                .filter((n) => n.group === g)
                .map((n) => {
                  const Icon = icons[n.id];
                  return (
                    <button
                      className={active === n.id ? styles.active : ''}
                      onClick={() => navigate(`/propietario/${n.id}`)}
                      key={n.id}
                    >
                      <Icon size={19} />
                      {n.label}
                      {n.id === 'notificaciones' &&
                        data.notifications.filter((x) => !x.isRead).length > 0 && (
                          <i>{data.notifications.filter((x) => !x.isRead).length}</i>
                        )}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>
        <div className={styles.profile}>
          <b>{user.firstName[0]}</b>
          <div>
            <strong>
              {user.firstName} {user.lastName}
            </strong>
            <span>Propietario</span>
          </div>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <strong>{ranch}</strong>
          <div>
            <span className={styles.connected}>
              <CheckCircle2 size={16} />
              Conectado
            </span>
            <button
              onClick={() => {
                persistentSession.clear();
                navigate('/login');
              }}
            >
              <LogOut size={16} />
              Salir
            </button>
          </div>
        </header>
        <main className={styles.main}>
          <div className={styles.heading}>
            <div>
              <h1>{titles[active][0]}</h1>
              <p>{titles[active][1]}</p>
            </div>
          </div>
          {loading ? (
            <div className={styles.loading}>
              <LoaderCircle />
              Cargando datos del rancho…
            </div>
          ) : data.context ? (
            views[active]
          ) : (
            <Card>
              <Empty label="Este usuario aún no tiene una organización y rancho relacionados en la base de datos." />
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
