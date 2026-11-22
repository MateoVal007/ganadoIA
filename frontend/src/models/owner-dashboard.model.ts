export type OwnerSection =
  | 'dashboard'
  | 'ganado'
  | 'movimientos'
  | 'zonas'
  | 'pesajes'
  | 'veterinaria'
  | 'alimentacion'
  | 'inventario'
  | 'finanzas'
  | 'reportes'
  | 'chat'
  | 'mensajes'
  | 'notificaciones'
  | 'colaboradores'
  | 'campo'
  | 'suscripcion'
  | 'ranchos'
  | 'perfil'
  | 'soporte';

export interface NavItem {
  id: OwnerSection;
  label: string;
  group: string;
}

export const ownerNavigation: NavItem[] = [
  { id: 'dashboard', label: 'Panel principal', group: 'PRINCIPAL' },
  { id: 'ranchos', label: 'Mis ranchos', group: 'PRINCIPAL' },
  { id: 'ganado', label: 'Ganado', group: 'PRINCIPAL' },
  { id: 'movimientos', label: 'Movimientos', group: 'PRINCIPAL' },
  { id: 'zonas', label: 'Zonas y corrales', group: 'PRINCIPAL' },
  { id: 'pesajes', label: 'Pesajes', group: 'PRINCIPAL' },
  { id: 'veterinaria', label: 'Veterinaria', group: 'OPERATIVO' },
  { id: 'alimentacion', label: 'Alimentación', group: 'OPERATIVO' },
  { id: 'inventario', label: 'Inventario', group: 'GESTIÓN' },
  { id: 'finanzas', label: 'Finanzas', group: 'GESTIÓN' },
  { id: 'reportes', label: 'Reportes', group: 'GESTIÓN' },
  { id: 'chat', label: 'Chat IA', group: 'EXTRAS' },
  { id: 'mensajes', label: 'Chat del rancho', group: 'EXTRAS' },
  { id: 'notificaciones', label: 'Notificaciones', group: 'EXTRAS' },
  { id: 'colaboradores', label: 'Colaboradores', group: 'CONFIGURACIÓN' },
  { id: 'campo', label: 'Reportes de campo', group: 'EXTRAS' },
  { id: 'suscripcion', label: 'Mi suscripción', group: 'CONFIGURACIÓN' },
  { id: 'perfil', label: 'Mi perfil', group: 'CONFIGURACIÓN' },
  { id: 'soporte', label: 'Contactar soporte', group: 'EXTRAS' },
];

export interface OwnerData {
  context: null | Record<string, unknown>;
  ranches: Array<Record<string, unknown>>;
  breeds: Array<Record<string, unknown>>;
  animals: Array<Record<string, unknown>>;
  zones: Array<Record<string, unknown>>;
  weights: Array<Record<string, unknown>>;
  movements: Array<Record<string, unknown>>;
  treatments: Array<Record<string, unknown>>;
  vaccinations: Array<Record<string, unknown>>;
  inventory: Array<Record<string, unknown>>;
  finances: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  collaborators: Array<Record<string, unknown>>;
  vaccines: Array<Record<string, unknown>>;
  vaccineCatalog: Array<Record<string, unknown>>;
  financialCategories: Array<Record<string, unknown>>;
  fieldReports: Array<Record<string, unknown>>;
  feedingPlans: Array<Record<string, unknown>>;
  feedingRecords: Array<Record<string, unknown>>;
  pendingInvitations: Array<Record<string, unknown>>;
  subscription: null | Record<string, unknown>;
}
