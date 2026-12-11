import { type OwnerSection, ownerNavigation } from '../../models/owner-dashboard.model';
import {
  type LucideIcon,
  LayoutDashboard,
  Beef,
  Activity,
  MapPin,
  Scale,
  Stethoscope,
  Wheat,
  Warehouse,
  DollarSign,
  FileBarChart,
  Bot,
  MessageCircle,
  Bell,
  Users,
  ClipboardList,
  CreditCard,
  Settings,
  Headphones,
  X,
  Menu,
  CheckCircle2,
  LogOut,
} from 'lucide-react';
import { useOwnerDashboard } from '../../controllers/useOwnerDashboard';
import type { AuthUser } from '../../models/auth.model';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { persistentSession } from '../../models/session.model';
import { useMobileNav } from '../../hooks/useMobileNav';
import { MobileNavBackdrop } from '../components/MobileNavBackdrop';
import { num, text } from '../../utils/owner-format';
import { Dashboard } from './DashboardOverview';
import { Ganado } from './CattleSection';
import { Movimientos } from './MovementsSection';
import { Zonas } from './ZonesSection';
import { Pesajes } from './WeightsSection';
import { Veterinaria } from './VeterinarySection';
import { Alimentacion } from './FeedingSection';
import { Inventario } from './InventorySection';
import { Finanzas } from './FinancesSection';
import { Reportes } from './ReportsSection';
import { ChatAssistant } from '../components/ChatAssistant';
import { RanchChat } from '../components/RanchChat';
import { Notificaciones } from './NotificationsSection';
import { Colaboradores } from './CollaboratorsSection';
import { Campo } from './FieldReportsSection';
import { Suscripcion } from './SubscriptionSection';
import { Ranchos } from './RanchesSection';
import { ProfileSettings } from '../components/ProfileSettings';
import { SupportCenter } from '../components/SupportCenter';
import styles from './OwnerDashboard.module.css';
import { FeedbackToast } from '../components/FeedbackToast';
import logoMark from '../../assets/brand/logo-mark.png';
import { ThemeToggle } from '../components/ThemeToggle';
import { authApi } from '../../controllers/auth.controller';
import { PageSkeleton } from '../components/PageSkeleton';

const icons: Record<OwnerSection, LucideIcon> = {
  dashboard: LayoutDashboard,
  ganado: Beef,
  movimientos: Activity,
  zonas: MapPin,
  pesajes: Scale,
  veterinaria: Stethoscope,
  alimentacion: Wheat,
  inventario: Warehouse,
  finanzas: DollarSign,
  reportes: FileBarChart,
  chat: Bot,
  mensajes: MessageCircle,
  notificaciones: Bell,
  colaboradores: Users,
  campo: ClipboardList,
  suscripcion: CreditCard,
  ranchos: Warehouse,
  perfil: Settings,
  soporte: Headphones,
};

const titles: Record<OwnerSection, [string, string]> = {
  dashboard: ['Panel principal', 'Resumen general de tu operación ganadera'],
  ganado: ['Gestión de Ganado', 'Animales registrados en el rancho activo'],
  movimientos: ['Movimientos y Ubicación', 'Historial de traslados entre zonas y ranchos'],
  zonas: ['Zonas y corrales', 'Administra los espacios y capacidades del rancho'],
  pesajes: ['Control de Pesajes', 'Seguimiento de peso por animal'],
  veterinaria: ['Módulo Veterinario', 'Vacunas y tratamientos registrados'],
  alimentacion: ['Alimentación', 'Planes y registros de alimentación'],
  inventario: ['Inventario', 'Alimentos, medicamentos, vacunas e insumos'],
  finanzas: ['Finanzas', 'Ingresos, gastos y resultados por rancho'],
  reportes: ['Reportes', 'Información consolidada de los módulos'],
  chat: ['Chat de Consultas IA', 'Consulta los datos disponibles de tu rancho'],
  mensajes: ['Chat del rancho', 'Conversa con los integrantes del rancho activo'],
  notificaciones: ['Notificaciones', 'Avisos importantes de tu rancho'],
  colaboradores: ['Colaboradores y Socios', 'Usuarios vinculados a tu organización'],
  campo: ['Reportes de campo', 'Novedades enviadas desde el rancho'],
  suscripcion: ['Mi Suscripción', 'Plan activo y límites contratados'],
  ranchos: ['Mis ranchos', 'Administra los ranchos permitidos por tu plan'],
  perfil: ['Configuración del perfil', 'Administra tus datos personales y preferencias'],
  soporte: ['Centro de soporte', 'Abre consultas y conversa con nuestro equipo'],
};

const roleLabels: Record<AuthUser['role'], string> = {
  PLATFORM_ADMIN: 'Administrador de plataforma',
  SUPPORT: 'Soporte',
  RANCH_OWNER: 'Propietario',
  CO_OWNER: 'Co-Propietario',
  VETERINARIAN: 'Veterinario',
  FIELD_COLLABORATOR: 'Colaborador de campo',
  PARTNER: 'Socio',
};

const sectionsByRole: Record<AuthUser['role'], OwnerSection[]> = {
  PLATFORM_ADMIN: ownerNavigation.map((item) => item.id),
  SUPPORT: [],
  RANCH_OWNER: ownerNavigation.filter((item) => item.id !== 'campo').map((item) => item.id),
  CO_OWNER: ownerNavigation
    .filter((item) => !['ranchos', 'campo'].includes(item.id))
    .map((item) => item.id),
  VETERINARIAN: [
    'dashboard',
    'pesajes',
    'veterinaria',
    'chat',
    'mensajes',
    'notificaciones',
    'soporte',
    'perfil',
  ],
  FIELD_COLLABORATOR: [
    'dashboard',
    'ganado',
    'movimientos',
    'alimentacion',
    'inventario',
    'campo',
    'chat',
    'mensajes',
    'notificaciones',
    'soporte',
    'perfil',
  ],
  PARTNER: [
    'dashboard',
    'finanzas',
    'reportes',
    'chat',
    'mensajes',
    'notificaciones',
    'soporte',
    'perfil',
  ],
};

export function OwnerDashboardPage() {
  const { section = 'dashboard' } = useParams(),
    navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(() => persistentSession.user());
  const mobileNav = useMobileNav();
  const allowedSections = user ? sectionsByRole[user.role] : [];
  const active = (
    allowedSections.includes(section as OwnerSection) ? section : 'dashboard'
  ) as OwnerSection;
  const {
    data,
    plans,
    selectedRanch,
    loading,
    toast,
    setToast,
    load,
    selectRanch: loadRanch,
    markRead,
    respondInvitation,
  } = useOwnerDashboard(user);
  const selectRanch = (ranchId: number) => {
    loadRanch(ranchId);
    if (user?.role === 'VETERINARIAN') navigate('/propietario/veterinaria');
    else if (user?.role === 'PARTNER') navigate('/propietario/finanzas');
    else if (user?.role === 'FIELD_COLLABORATOR') navigate('/propietario/ganado');
  };
  if (!persistentSession.token() || !user) return <Navigate to="/login" replace />;
  if (user.subscriptionLocked) return <Navigate to="/suscripcion-vencida" replace />;
  const views: Record<OwnerSection, ReactNode> = {
    dashboard: (
      <Dashboard
        data={data}
        role={user.role}
        onSelect={selectRanch}
        onInvitationRespond={respondInvitation}
      />
    ),
    ganado: (
      <Ganado
        data={data}
        canWrite={['RANCH_OWNER', 'CO_OWNER', 'FIELD_COLLABORATOR'].includes(user.role)}
        canManage={['RANCH_OWNER', 'CO_OWNER'].includes(user.role)}
        onChanged={load}
        notify={setToast}
      />
    ),
    movimientos: (
      <Movimientos
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    zonas: <Zonas data={data} onChanged={load} notify={setToast} />,
    pesajes: (
      <Pesajes
        data={data}
        canWrite={user.role === 'VETERINARIAN'}
        onChanged={load}
        notify={setToast}
      />
    ),
    veterinaria: (
      <Veterinaria
        data={data}
        canWrite={user.role === 'VETERINARIAN'}
        onChanged={load}
        notify={setToast}
      />
    ),
    alimentacion: (
      <Alimentacion
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    inventario: (
      <Inventario
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    finanzas: (
      <Finanzas
        data={data}
        canWrite={['RANCH_OWNER', 'CO_OWNER'].includes(user.role)}
        onChanged={load}
        notify={setToast}
      />
    ),
    reportes: <Reportes data={data} />,
    chat: <ChatAssistant ranchId={num(data.context?.ranchId) || selectedRanch} notify={setToast} />,
    mensajes: <RanchChat ranchId={num(data.context?.ranchId) || selectedRanch} notify={setToast} />,
    notificaciones: <Notificaciones data={data} onRead={markRead} />,
    colaboradores: (
      <Colaboradores
        data={data}
        canInvite={user.role === 'RANCH_OWNER'}
        onChanged={load}
        notify={setToast}
      />
    ),
    campo: (
      <Campo
        data={data}
        canWrite={user.role === 'FIELD_COLLABORATOR'}
        onChanged={load}
        notify={setToast}
      />
    ),
    suscripcion: <Suscripcion data={data} plans={plans} />,
    ranchos: <Ranchos data={data} onChanged={load} notify={setToast} />,
    perfil: <ProfileSettings user={user} notify={setToast} onUpdated={setUser} />,
    soporte: (
      <SupportCenter ranchId={num(data.context?.ranchId) || selectedRanch} notify={setToast} />
    ),
  };
  const ranch = text(data.context?.ranchName, 'Mi Rancho');
  const usesOwnerSelector = ['CO_OWNER', 'VETERINARIAN', 'FIELD_COLLABORATOR', 'PARTNER'].includes(
    user.role,
  );
  const owners = data.ranches.reduce<Array<{ id: string; name: string }>>((result, item) => {
    const id = text(item.ownerUserId, '');
    if (id && !result.some((owner) => owner.id === id))
      result.push({ id, name: text(item.ownerName, text(item.organizationName)) });
    return result;
  }, []);
  const activeOwnerId = text(data.context?.ownerUserId, owners[0]?.id ?? '');
  const visibleRanches = usesOwnerSelector
    ? data.ranches.filter((item) => text(item.ownerUserId, '') === activeOwnerId)
    : data.ranches;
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
        <div className={styles.ranchSelectors}>
          {usesOwnerSelector && (
            <label>
              Propietario
              <select
                value={activeOwnerId}
                disabled={!owners.length}
                onChange={(event) => {
                  const firstRanch = data.ranches.find(
                    (item) => text(item.ownerUserId, '') === event.target.value,
                  );
                  if (firstRanch) selectRanch(num(firstRanch.ranchId));
                }}
              >
                {owners.map((owner) => (
                  <option value={owner.id} key={owner.id}>
                    {owner.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Rancho activo
            <select
              value={text(data.context?.ranchId, '')}
              disabled={!visibleRanches.length}
              onChange={(event) => selectRanch(Number(event.target.value))}
            >
              {visibleRanches.map((item) => (
                <option value={text(item.ranchId)} key={text(item.ranchId)}>
                  {text(item.ranchName)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <nav>
          {[
            ...new Set(
              ownerNavigation
                .filter((n) => allowedSections.includes(n.id) && n.id !== 'notificaciones')
                .map((n) => n.group),
            ),
          ].map((g) => (
            <div key={g}>
              <small>{g}</small>
              {ownerNavigation
                .filter(
                  (n) =>
                    n.group === g && allowedSections.includes(n.id) && n.id !== 'notificaciones',
                )
                .map((n) => {
                  const Icon = icons[n.id];
                  return (
                    <button
                      type="button"
                      className={active === n.id ? styles.active : ''}
                      onClick={() => navigate(`/propietario/${n.id}`)}
                      key={n.id}
                    >
                      <Icon size={19} />
                      {n.id === 'movimientos' && user.role === 'FIELD_COLLABORATOR'
                        ? 'Movimiento de vacas'
                        : n.label}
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
            <span>{roleLabels[user.role]}</span>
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
          <strong>{ranch}</strong>
          <div>
            <ThemeToggle />
            {allowedSections.includes('notificaciones') && (
              <button
                type="button"
                className={styles.notificationButton}
                aria-label="Abrir notificaciones"
                onClick={() => navigate('/propietario/notificaciones')}
              >
                <Bell size={19} />
                {data.notifications.some((item) => !item.isRead) && (
                  <i>{data.notifications.filter((item) => !item.isRead).length}</i>
                )}
              </button>
            )}
            <span className={styles.connected}>
              <CheckCircle2 size={16} />
              Conectado
            </span>
            <button
              type="button"
              onClick={() => {
                authApi.logout();
                navigate('/');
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
            <PageSkeleton label="Cargando datos del rancho…" />
          ) : (
            <div key={active} className={styles.view}>
              {views[active]}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
