import type { ComponentType } from 'react';
import {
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
  Bell,
  Users,
  ClipboardList,
  CreditCard,
  Settings,
  Headphones,
  Bot,
  MessageCircle,
} from 'lucide-react-native';

export type NavItem = { id: string; label: string; group: string };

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
  { id: 'soporte', label: 'Contactar soporte', group: 'EXTRAS' },
  { id: 'suscripcion', label: 'Mi suscripción', group: 'CONFIGURACIÓN' },
  { id: 'perfil', label: 'Mi perfil', group: 'CONFIGURACIÓN' },
];

/** Título y subtítulo de cada sección, los mismos que el encabezado del panel web. */
export const sectionTitles: Record<string, [string, string]> = {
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

export type OwnerRole =
  'RANCH_OWNER' | 'CO_OWNER' | 'VETERINARIAN' | 'FIELD_COLLABORATOR' | 'PARTNER';

export const sectionsByRole: Record<OwnerRole, string[]> = {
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

export const roleLabels: Record<OwnerRole, string> = {
  RANCH_OWNER: 'Propietario',
  CO_OWNER: 'Co-Propietario',
  VETERINARIAN: 'Veterinario',
  FIELD_COLLABORATOR: 'Colaborador de campo',
  PARTNER: 'Socio',
};

export const moduleIcons: Record<string, ComponentType<{ size?: number; color?: string }>> = {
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
