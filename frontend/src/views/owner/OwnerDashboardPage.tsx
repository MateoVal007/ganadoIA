import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  cattleRows,
  notificationRows,
  ownerNavigation,
  type OwnerSection,
} from '../../models/owner-dashboard.model';
import styles from './OwnerDashboard.module.css';

const titles: Record<OwnerSection, [string, string]> = {
  dashboard: ['Dashboard', 'Resumen general de tu operación ganadera'],
  ganado: ['Gestión de Ganado', 'Animales registrados en el rancho activo'],
  movimientos: ['Movimientos y Ubicación', 'Historial de traslados entre zonas y ranchos'],
  pesajes: ['Control de Pesajes', 'Registro y seguimiento de peso por animal o lote'],
  veterinaria: ['Módulo Veterinario', 'Control sanitario, vacunas, tratamientos y calendario'],
  alimentacion: ['Alimentación', 'Registro de alimentos suministrados y costos'],
  inventario: ['Inventario', 'Alimentos, medicamentos, vacunas e insumos'],
  finanzas: ['Finanzas', 'Ingresos, gastos y resultados por rancho'],
  reportes: ['Reportes', 'Genera, filtra y descarga reportes en PDF o Excel'],
  chat: ['Chat de Consultas IA', 'Consulta información de tu rancho en lenguaje natural'],
  notificaciones: ['Notificaciones', 'Avisos y tareas importantes de tu rancho'],
  colaboradores: ['Colaboradores y Socios', 'Gestiona usuarios y accesos a tus ranchos'],
  suscripcion: ['Mi Suscripción', 'Gestiona tu plan, pagos y método de facturación'],
};

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`${styles.card} ${className}`}>{children}</section>;
}
function Metric({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  icon: string;
}) {
  return (
    <Card>
      <div className={styles.metricIcon}>{icon}</div>
      <small>{label}</small>
      <strong className={styles.metricValue}>{value}</strong>
      {note && <span className={styles.muted}>{note}</span>}
    </Card>
  );
}
function Metrics({ items }: { items: Array<[string, string, string, string?]> }) {
  return (
    <div className={styles.metrics}>
      {items.map(([label, value, icon, note]) => (
        <Metric key={label} label={label} value={value} icon={icon} note={note} />
      ))}
    </div>
  );
}
function Actions({ primary = '+ Registrar', excel = true }: { primary?: string; excel?: boolean }) {
  return (
    <div className={styles.actions}>
      {excel && (
        <>
          <button>⬇ Descargar plantilla</button>
          <button>📥 Importar Excel</button>
          <button>📤 Exportar</button>
        </>
      )}
      <button className={styles.primary}>{primary}</button>
    </div>
  );
}
function Progress({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className={styles.progressRow}>
      <div>
        <span>{label}</span>
        <span>{detail}</span>
      </div>
      <div className={styles.track}>
        <i style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
function Dashboard({ ranch }: { ranch: string }) {
  return (
    <>
      <div className={styles.trial}>
        ⚠️ <strong>Prueba gratuita:</strong> Te quedan 4 días de acceso. <u>Activar plan ahora →</u>
      </div>
      <Metrics
        items={[
          ['TOTAL ANIMALES', '12', '🐄', '6 machos · 6 hembras'],
          ['EN TRATAMIENTO', '1', '🩺', 'Requiere atención veterinaria'],
          ['GESTANTES', '2', '🧬', 'Partos próximos estimados'],
          ['ALERTAS ACTIVAS', '3', '⚠️', '3 requieren atención'],
        ]}
      />
      <div className={styles.twoColumns}>
        <Card>
          <h2>Mi rancho</h2>
          <div className={styles.listRow}>
            <div>
              <strong>{ranch}</strong>
              <span>Bolivia · Engorde · 850 ha</span>
            </div>
            <b>12 animales</b>
          </div>
          <h2>Animales recientes</h2>
          {cattleRows.slice(0, 3).map((r) => (
            <div className={styles.listRow} key={r[0]}>
              <span>
                🐄 Caravana {r[0]} · {r[2]}
              </span>
              <b>{r[4]}</b>
            </div>
          ))}
        </Card>
        <Card>
          <h2>Alertas urgentes</h2>
          {notificationRows.slice(0, 4).map((n) => (
            <div className={styles.alert} key={n[1]}>
              <strong>
                {n[0]} {n[1]}
              </strong>
              <span>{n[2]}</span>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
function Ganado() {
  const [query, setQuery] = useState('');
  const rows = cattleRows.filter((r) => r.join(' ').toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <Actions primary="+ Registrar animal" />
      <Card>
        <div className={styles.filters}>
          <input
            placeholder="🔍 Buscar por caravana, código o raza…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select>
            <option>Todos los sexos</option>
            <option>Hembra</option>
            <option>Macho</option>
          </select>
          <select>
            <option>Todas las razas</option>
            <option>Angus</option>
            <option>Brahman</option>
          </select>
        </div>
      </Card>
      <Card className={styles.tableCard}>
        <table>
          <thead>
            <tr>
              {['CARAVANA', 'SEXO', 'RAZA', 'EDAD', 'PESO', 'ZONA', 'CONDICIÓN'].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((v, i) => (
                  <td key={i}>
                    {i === 0 ? `🐄 ${v}` : i === 6 ? <span className={styles.badge}>{v}</span> : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
const zones = [
  ['Potrero Norte', '67/80', 84],
  ['Corral de Engorde A', '58/60', 97],
  ['Zona Veterinaria', '4/20', 20],
  ['Potrero Sur', '72/90', 80],
  ['Corral de Aislamiento', '3/15', 20],
  ['Comedero Central', '86/100', 86],
] as const;
function Movimientos() {
  return (
    <>
      <Actions primary="+ Registrar movimiento" excel={false} />
      <Metrics
        items={[
          ['MOVIMIENTOS (MES)', '12', '🔄'],
          ['ANIMALES MOVIDOS', '28', '🐄'],
          ['ZONAS ACTIVAS', '8', '🗺️'],
          ['LOTES REGISTRADOS', '4', '📦'],
        ]}
      />
      <Card>
        <h2>Estado actual de zonas</h2>
        <div className={styles.zoneGrid}>
          {zones.map((z) => (
            <div className={styles.zone} key={z[0]}>
              <strong>{z[0]}</strong>
              <b>{z[1]}</b>
              <div className={styles.track}>
                <i style={{ width: `${z[2]}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>
      <SimpleTable
        title="Historial de movimientos"
        headers={['ANIMAL / LOTE', 'ORIGEN', 'DESTINO', 'FECHA', 'MOTIVO']}
        rows={[
          [
            'Vaca 0004',
            'Potrero Norte',
            'Zona Veterinaria',
            '2026-09-10 09:30',
            'Tratamiento médico',
          ],
          ['Lote Engorde A', 'Potrero Este', 'Corral A', '2026-09-09 15:10', 'Pesaje'],
        ]}
      />
    </>
  );
}
function Pesajes() {
  return (
    <>
      <Actions primary="+ Registrar pesaje" />
      <Metrics
        items={[
          ['PESAJES (MES)', '25', '⚖️'],
          ['PESO PROMEDIO', '432 kg', '📊'],
          ['GANANCIA PROMEDIO', '+41 kg/mes', '📈'],
          ['ANOMALÍAS', '1', '⚠️'],
        ]}
      />
      <Card>
        <h2>Evolución de peso — Caravana 0001</h2>
        <div className={styles.chart}>
          {[280, 310, 345, 380, 425, 485].map((v, i) => (
            <div key={v}>
              <i style={{ height: `${v / 2.5}px` }} />
              <b>{v}</b>
              <span>{['Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago'][i]}</span>
            </div>
          ))}
        </div>
      </Card>
      <SimpleTable
        title="Historial de pesajes"
        headers={['CARAVANA', 'FECHA', 'PESO', 'MÉTODO', 'RESPONSABLE']}
        rows={[
          ['0001', '2026-09-10', '485 kg', 'Báscula electrónica', 'Luis Pérez'],
          ['0005', '2026-09-09', '497 kg', 'Báscula electrónica', 'Luis Pérez'],
        ]}
      />
    </>
  );
}
function Veterinaria() {
  return (
    <>
      <Actions primary="+ Registrar tratamiento" />
      <div className={styles.tabs}>
        Dashboard · Vacunas · Tratamientos · Enfermedades · Calendario
      </div>
      <Metrics
        items={[
          ['ANIMALES EN TRATAMIENTO', '2', '🩺'],
          ['VACUNAS PENDIENTES', '2', '💉'],
          ['VACUNAS APLICADAS', '2', '✅'],
          ['ENFERMEDADES ACTIVAS', '2', '🦠'],
        ]}
      />
      <div className={styles.twoColumns}>
        <Card>
          <h2>Tratamientos activos</h2>
          {['Animal 0004 — Mastitis leve', 'Animal 0007 — Fiebre de transporte'].map((x) => (
            <div className={styles.treatment} key={x}>
              <strong>{x}</strong>
              <span>Tratamiento activo · Revisión programada</span>
            </div>
          ))}
        </Card>
        <Card>
          <h2>Próximas vacunas</h2>
          {[
            'Fiebre Aftosa — Animal 0004',
            'Brucelosis — Animales 0006, 0010, 0012',
            'Carbunco sintomático — Lote A',
          ].map((x) => (
            <div className={styles.listRow} key={x}>
              <span>{x}</span>
              <span className={styles.badge}>Pendiente</span>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
function Alimentacion() {
  return (
    <>
      <Actions primary="+ Registrar alimento" excel={false} />
      <Metrics
        items={[
          ['COSTO TOTAL', '$7,004', '💰'],
          ['COSTO ESTA SEMANA', '$3,264', '📅'],
          ['TIPOS DE ALIMENTO', '4', '🌾'],
          ['REGISTROS TOTALES', '6', '📋'],
        ]}
      />
      <Card>
        <h2>Costo por tipo de alimento</h2>
        <Progress label="Maíz molido" value={40} detail="$2,790 (40%)" />
        <Progress label="Sorgo forrajero" value={23} detail="$1,634 (23%)" />
        <Progress label="Heno de alfalfa" value={21} detail="$1,440 (21%)" />
        <Progress label="Pasta de soya" value={16} detail="$1,140 (16%)" />
      </Card>
      <SimpleTable
        title="Registros de alimentación"
        headers={['FECHA', 'ALIMENTO', 'CANTIDAD', 'COSTO UNITARIO', 'COSTO TOTAL']}
        rows={[
          ['2026-09-10', 'Maíz molido', '320 kg', '$4.50/kg', '$1,440'],
          ['2026-09-09', 'Sorgo forrajero', '220 kg', '$3.80/kg', '$836'],
        ]}
      />
    </>
  );
}
function Inventario() {
  return (
    <>
      <Actions primary="+ Agregar producto" />
      <Metrics
        items={[
          ['TOTAL PRODUCTOS', '8', '📦'],
          ['BAJO STOCK', '3', '⚠️'],
          ['POR VENCER (30 DÍAS)', '1', '📅'],
          ['CATEGORÍAS', '4', '🗂️'],
        ]}
      />
      <SimpleTable
        title="Inventario actual"
        headers={['CÓDIGO', 'PRODUCTO', 'CATEGORÍA', 'CANTIDAD', 'MÍNIMO', 'PRECIO', 'ESTADO']}
        rows={[
          ['ALI-001', 'Maíz molido', 'Alimento', '4800 kg', '1000 kg', '$4.5/kg', 'OK'],
          ['ALI-003', 'Pasta de soya', 'Alimento', '380 kg', '400 kg', '$12/kg', 'Bajo stock'],
          ['MED-001', 'Oxitetraciclina 20%', 'Medicamento', '850 ml', '500 ml', '$0.85/ml', 'OK'],
        ]}
      />
    </>
  );
}
function Finanzas() {
  return (
    <>
      <Actions primary="+ Registrar movimiento" excel={false} />
      <div className={styles.tabs}>Resumen · Ingresos · Gastos · Comparación</div>
      <Metrics
        items={[
          ['INGRESOS TOTALES', '$240,000', '📈'],
          ['GASTOS TOTALES', '$62,950', '📉'],
          ['RESULTADO NETO', '$177,050', '💰'],
        ]}
      />
      <div className={styles.twoColumns}>
        <Card>
          <h2>Distribución de gastos</h2>
          <Progress label="Nómina" value={67} detail="$42,000" />
          <Progress label="Alimentación" value={14} detail="$9,000" />
          <Progress label="Veterinaria" value={5} detail="$3,450" />
        </Card>
        <Card>
          <h2>Ingresos por categoría</h2>
          <Progress label="Venta ganado" value={95} detail="$228,000" />
          <Progress label="Venta leche" value={5} detail="$12,000" />
        </Card>
      </div>
    </>
  );
}
const reports = [
  'Inventario de animales',
  'Control de peso',
  'Movimientos',
  'Vacunación',
  'Enfermedades',
  'Alimentación',
  'Finanzas',
  'Inventario',
  'Reproducción',
];
function Reportes() {
  return (
    <div className={styles.reportGrid}>
      {reports.map((r, i) => (
        <Card key={r}>
          <h2>
            {['🐄', '⚖️', '🔄', '💉', '🦠', '🌾', '💰', '📦', '🧬'][i]} {r}
          </h2>
          <p className={styles.muted}>Información consolidada del rancho activo</p>
          <div className={styles.reportButtons}>
            <button>Vista previa</button>
            <button>📄 PDF</button>
            <button>📊 Excel</button>
          </div>
        </Card>
      ))}
    </div>
  );
}
function Chat() {
  const [messages, setMessages] = useState([
    'Hola, puedo consultar la información registrada de tu rancho.',
  ]);
  const [text, setText] = useState('');
  const send = () => {
    if (!text.trim()) return;
    setMessages([
      ...messages,
      text,
      'Según los datos actuales del rancho, hay 12 animales registrados y 2 vacunas pendientes.',
    ]);
    setText('');
  };
  return (
    <div className={styles.chatLayout}>
      <Card className={styles.chat}>
        <div className={styles.messages}>
          {messages.map((m, i) => (
            <div key={i} className={i % 3 === 1 ? styles.userMessage : styles.botMessage}>
              {m}
            </div>
          ))}
        </div>
        <div className={styles.chatInput}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="Escribe tu consulta sobre el rancho…"
          />
          <button className={styles.primary} onClick={send}>
            Enviar
          </button>
        </div>
      </Card>
      <Card>
        <h2>Sugerencias</h2>
        {[
          '¿Cuántos animales tengo?',
          '¿Qué vacunas están pendientes?',
          '¿Dónde está el ganado?',
        ].map((s) => (
          <button className={styles.suggestion} onClick={() => setText(s)} key={s}>
            {s}
          </button>
        ))}
      </Card>
    </div>
  );
}
function Notificaciones() {
  const [read, setRead] = useState<string[]>([]);
  return (
    <>
      <div className={styles.actions}>
        <button onClick={() => setRead(notificationRows.map((n) => n[1]))}>
          Marcar todas como leídas
        </button>
      </div>
      {notificationRows.map((n) => (
        <Card className={read.includes(n[1]) ? styles.read : ''} key={n[1]}>
          <div className={styles.notification}>
            <span className={styles.bigIcon}>{n[0]}</span>
            <div>
              <strong>{n[1]}</strong>
              <span>{n[2]}</span>
            </div>
            {n[3] && <span className={styles.urgent}>{n[3]}</span>}
            <button onClick={() => setRead([...read, n[1]])}>Marcar leída</button>
          </div>
        </Card>
      ))}
    </>
  );
}
function Colaboradores() {
  return (
    <>
      <Actions primary="+ Invitar colaborador" excel={false} />
      <SimpleTable
        title="Equipo del rancho"
        headers={['USUARIO', 'ROL', 'RANCHOS ASIGNADOS', 'ESTADO', 'ÚLTIMO ACCESO', 'ACCIONES']}
        rows={[
          ['Luis Pérez', 'Colaborador de campo', 'Mi Rancho', 'Activo', 'Hoy 08:45', 'Editar'],
          ['Ana Torres', 'Co-Propietario', 'Mi Rancho', 'Activo', 'Hoy 07:30', 'Editar'],
          ['Dr. Roberto Sánchez', 'Veterinario', 'Mi Rancho', 'Activo', 'Ayer 11:00', 'Editar'],
          ['Pedro Ramírez', 'Socio', 'Mi Rancho', 'Activo', '25 Ago 10:30', 'Editar'],
        ]}
      />
    </>
  );
}
function Suscripcion() {
  return (
    <>
      <Metrics
        items={[
          ['PLAN ACTUAL', 'Estándar', '💳'],
          ['DÍAS RESTANTES', '4', '⏱️'],
          ['PRÓXIMA RENOVACIÓN', '3 Oct 2026', '📅'],
        ]}
      />
      <Card>
        <h2>Uso de límites del plan</h2>
        <Progress label="Animales" value={68} detail="342 / 500" />
        <Progress label="Colaboradores" value={70} detail="7 / 10" />
        <Progress label="Ranchos" value={60} detail="3 / 5" />
        <Progress label="Consultas IA" value={25} detail="38 / 150" />
      </Card>
      <h2>Comparar planes</h2>
      <div className={styles.planGrid}>
        {['Básico $499', 'Estándar $899', 'Premium $1,499', 'Platinum $2,499'].map((p, i) => (
          <Card key={p}>
            <h2>{p}</h2>
            <p>Facturación mensual</p>
            <p>✓ Gestión de ganado</p>
            <p>✓ Reportes y notificaciones</p>
            <button className={i === 1 ? styles.primary : ''}>
              {i === 1 ? 'Plan actual' : 'Seleccionar'}
            </button>
          </Card>
        ))}
      </div>
    </>
  );
}
function SimpleTable({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: string[];
  rows: string[][];
}) {
  return (
    <Card className={styles.tableCard}>
      <h2>{title}</h2>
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
              {r.map((v, j) => (
                <td key={j}>
                  {j === r.length - 1 && ['OK', 'Activo'].includes(v) ? (
                    <span className={styles.badge}>{v}</span>
                  ) : (
                    v
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function OwnerDashboardPage() {
  const { section = 'dashboard' } = useParams();
  const navigate = useNavigate();
  const valid = ownerNavigation.some((n) => n.id === section);
  const active = (valid ? section : 'dashboard') as OwnerSection;
  const user = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem('authUser') || 'null');
    } catch {
      return null;
    }
  }, []);
  const ranch = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem('ownerRanch') || 'null');
    } catch {
      return null;
    }
  }, []);
  if (!sessionStorage.getItem('accessToken') || !user) return <Navigate to="/login" replace />;
  const content: Record<OwnerSection, ReactNode> = {
    dashboard: <Dashboard ranch={ranch?.ranchName || 'Mi Rancho'} />,
    ganado: <Ganado />,
    movimientos: <Movimientos />,
    pesajes: <Pesajes />,
    veterinaria: <Veterinaria />,
    alimentacion: <Alimentacion />,
    inventario: <Inventario />,
    finanzas: <Finanzas />,
    reportes: <Reportes />,
    chat: <Chat />,
    notificaciones: <Notificaciones />,
    colaboradores: <Colaboradores />,
    suscripcion: <Suscripcion />,
  };
  const logout = () => {
    sessionStorage.clear();
    navigate('/login');
  };
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <b>G</b> GanadoIA
        </div>
        <label>
          Rancho activo
          <select>
            <option>{ranch?.ranchName || 'Mi Rancho'}</option>
          </select>
        </label>
        <nav>
          {[...new Set(ownerNavigation.map((n) => n.group))].map((group) => (
            <div key={group}>
              <small>{group}</small>
              {ownerNavigation
                .filter((n) => n.group === group)
                .map((n) => (
                  <button
                    className={active === n.id ? styles.active : ''}
                    onClick={() => navigate(`/propietario/${n.id}`)}
                    key={n.id}
                  >
                    <span>{n.icon}</span>
                    {n.label}
                    {n.id === 'notificaciones' && <i>4</i>}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <div className={styles.profile}>
          <b>{(user.firstName?.[0] || 'P').toUpperCase()}</b>
          <div>
            <strong>
              {user.firstName || 'Propietario'} {user.lastName || ''}
            </strong>
            <span>Propietario</span>
          </div>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <strong>{ranch?.ranchName || 'Mi Rancho'}</strong>
          <div>
            <span className={styles.connected}>● Conectado</span>
            <span>
              🔔 <b>4</b>
            </span>
            <button onClick={logout}>Salir</button>
          </div>
        </header>
        <main className={styles.main}>
          <div className={styles.heading}>
            <div>
              <h1>{titles[active][0]}</h1>
              <p>{titles[active][1]}</p>
            </div>
          </div>
          {content[active]}
        </main>
      </div>
    </div>
  );
}
