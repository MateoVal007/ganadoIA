export const text = (v: unknown, f = '—') =>
  v === null || v === undefined || v === '' ? f : String(v);

export const num = (v: unknown) => Number(v ?? 0);

const dayFormat = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium' });
// Mismo formato pero leyendo el día tal cual, sin convertirlo a la zona horaria del navegador.
const calendarDayFormat = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

/**
 * Formatea una fecha. Un día del calendario ("2026-11-05", columnas DATE) se muestra tal cual:
 * leído como hora UTC y convertido a Bolivia (UTC-4) se correría al día anterior.
 */
export const date = (v: unknown) => {
  if (!v) return '—';
  const value = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return calendarDayFormat.format(new Date(`${value}T00:00:00Z`));
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : dayFormat.format(parsed);
};

export const datetimeLocal = (v: unknown) => {
  const parsed = new Date(String(v ?? ''));
  return Number.isNaN(parsed.getTime())
    ? ''
    : new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const todayLocal = () => datetimeLocal(new Date()).slice(0, 10);

export const money = (v: unknown, c = 'BOB') =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency: c }).format(num(v));

export const statusLabels: Record<string, string> = {
  ACTIVE: 'Activo',
  INVITED: 'Invitación pendiente',
  INACTIVE: 'Inactivo',
  PENDING: 'Pendiente',
  TRIAL: 'Prueba',
  PAYMENT_FAILED: 'Pago rechazado',
  HEALTHY: 'Sana',
  SICK: 'Enferma',
  IN_TREATMENT: 'En tratamiento',
  OBSERVATION: 'En observación',
  SOLD: 'Vendida',
  DEAD: 'Fallecida',
  TRANSFERRED: 'Transferida',
  MISSING: 'Extraviada',
  PLANNED: 'Planificado',
  PAUSED: 'Pausado',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  EXPIRED: 'Vencido',
  OVERDUE: 'Vencida',
  AVAILABLE: 'Disponible',
  LOW_STOCK: 'Bajo stock',
  NEW: 'Nueva',
  IN_REVIEW: 'En revisión',
  WAITING_RESPONSE: 'Esperando respuesta',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
  MALE: 'Macho',
  FEMALE: 'Hembra',
  FOOD: 'Alimento',
  MEDICATION: 'Medicamento',
  VACCINE: 'Vacuna',
  TOOL: 'Herramienta',
  SUPPLY: 'Insumo',
  OTHER: 'Otro',
  INCOME: 'Ingreso',
  EXPENSE: 'Gasto',
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

export const translatedText = (value: unknown) => {
  const raw = text(value);
  return statusLabels[raw.trim().toUpperCase()] ?? raw;
};

// Nivel de ocupación para colorear medidores: verde normal, ámbar cerca del límite, rojo al tope.
export const meterLevel = (used: number, limit: number) =>
  limit > 0 ? (used >= limit ? 'full' : used / limit >= 0.85 ? 'high' : undefined) : undefined;
