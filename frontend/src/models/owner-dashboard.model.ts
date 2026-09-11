export type OwnerSection =
  | 'dashboard'
  | 'ganado'
  | 'movimientos'
  | 'pesajes'
  | 'veterinaria'
  | 'alimentacion'
  | 'inventario'
  | 'finanzas'
  | 'reportes'
  | 'chat'
  | 'notificaciones'
  | 'colaboradores'
  | 'suscripcion';

export interface NavItem {
  id: OwnerSection;
  label: string;
  icon: string;
  group: string;
}

export const ownerNavigation: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', group: 'PRINCIPAL' },
  { id: 'ganado', label: 'Ganado', icon: '🐄', group: 'PRINCIPAL' },
  { id: 'movimientos', label: 'Movimientos', icon: '🔄', group: 'PRINCIPAL' },
  { id: 'pesajes', label: 'Pesajes', icon: '⚖️', group: 'PRINCIPAL' },
  { id: 'veterinaria', label: 'Veterinaria', icon: '🩺', group: 'OPERATIVO' },
  { id: 'alimentacion', label: 'Alimentación', icon: '🌾', group: 'OPERATIVO' },
  { id: 'inventario', label: 'Inventario', icon: '📦', group: 'GESTIÓN' },
  { id: 'finanzas', label: 'Finanzas', icon: '💰', group: 'GESTIÓN' },
  { id: 'reportes', label: 'Reportes', icon: '📋', group: 'GESTIÓN' },
  { id: 'chat', label: 'Chat IA', icon: '🤖', group: 'EXTRAS' },
  { id: 'notificaciones', label: 'Notificaciones', icon: '🔔', group: 'EXTRAS' },
  { id: 'colaboradores', label: 'Colaboradores', icon: '👥', group: 'CONFIGURACIÓN' },
  { id: 'suscripcion', label: 'Mi suscripción', icon: '💳', group: 'CONFIGURACIÓN' },
];

export const cattleRows = [
  ['0001', 'Macho', 'Angus', '4a 6m', '485 kg', 'Corral de Engorde A', 'Sano'],
  ['0002', 'Hembra', 'Brahman', '5a 2m', '380 kg', 'Potrero Norte', 'Sano'],
  ['0003', 'Macho', 'Charolais', '3a 8m', '310 kg', 'Potrero Norte', 'Sano'],
  ['0004', 'Hembra', 'Hereford', '5a 10m', '420 kg', 'Potrero Sur', 'En tratamiento'],
  ['0005', 'Macho', 'Simmental', '4a 1m', '512 kg', 'Corral de Engorde A', 'Sano'],
  ['0006', 'Hembra', 'Angus', '5a 4m', '395 kg', 'Potrero Sur', 'Gestante'],
];

export const notificationRows = [
  ['💉', 'Vacuna Fiebre Aftosa programada — Animal 0004', 'hace 2h', 'Urgente'],
  ['📦', 'Pasta de soya por debajo del stock mínimo', 'hace 4h', 'Urgente'],
  ['🩺', 'Animal 0007 en tratamiento activo — Revisar evolución', 'hace 6h', ''],
  ['💳', 'Tu prueba gratuita vence en 4 días', 'hace 8h', 'Urgente'],
  ['🧬', 'Vaca 0006 — Parto estimado en 15 días', 'ayer', ''],
];
