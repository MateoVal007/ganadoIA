/**
 * Qué se puede hacer sin conexión: el trabajo de campo del rancho (ganado, pesajes, zonas,
 * sanidad, alimentación, inventario, finanzas y reportes). Lo que depende del servidor en el
 * momento (invitar colaboradores, pagos, chat con IA, soporte, perfil) necesita conexión.
 */
const recordLabels: Record<string, string> = {
  animals: 'Edición de animal',
  zones: 'Edición de zona o corral',
  ranches: 'Edición de rancho',
  finances: 'Edición de movimiento financiero',
  inventory: 'Edición de inventario',
  vaccinations: 'Edición de vacunación',
  treatments: 'Edición de tratamiento',
  fieldReports: 'Edición de reporte de campo',
  feeding: 'Edición de plan de alimentación',
};

const rules: Array<{
  method: string;
  pattern: RegExp;
  label: (body: Record<string, unknown>) => string;
}> = [
  {
    method: 'POST',
    pattern: /^\/owner\/animals$/,
    label: (body) => {
      const count = Array.isArray(body.animals) ? body.animals.length : 1;
      return count > 1 ? `Registro de ${count} animales` : 'Registro de animal';
    },
  },
  { method: 'POST', pattern: /^\/owner\/animals\/-?\d+\/delete$/, label: () => 'Baja de animal' },
  {
    method: 'POST',
    pattern: /^\/owner\/animals\/-?\d+\/mark-sold$/,
    label: () => 'Venta de animal',
  },
  { method: 'POST', pattern: /^\/owner\/zones$/, label: () => 'Nueva zona o corral' },
  { method: 'POST', pattern: /^\/owner\/ranches$/, label: () => 'Nuevo rancho' },
  { method: 'POST', pattern: /^\/owner\/finances$/, label: () => 'Movimiento financiero' },
  { method: 'POST', pattern: /^\/owner\/inventory$/, label: () => 'Producto de inventario' },
  { method: 'POST', pattern: /^\/owner\/vaccinations$/, label: () => 'Vacunación' },
  { method: 'POST', pattern: /^\/owner\/weights$/, label: () => 'Pesaje' },
  { method: 'POST', pattern: /^\/owner\/movements$/, label: () => 'Movimiento de vacas' },
  { method: 'POST', pattern: /^\/owner\/treatments$/, label: () => 'Tratamiento' },
  { method: 'POST', pattern: /^\/owner\/field-reports$/, label: () => 'Reporte de campo' },
  { method: 'POST', pattern: /^\/owner\/feeding-plans$/, label: () => 'Plan de alimentación' },
  { method: 'PUT', pattern: /^\/owner\/weights\/-?\d+$/, label: () => 'Edición de pesaje' },
  {
    method: 'PUT',
    pattern: /^\/owner\/feeding-plans\/-?\d+$/,
    label: () => 'Edición de plan de alimentación',
  },
  {
    method: 'PUT',
    pattern: /^\/owner\/records\/(\w+)\/-?\d+$/,
    label: () => 'Edición de registro',
  },
  { method: 'POST', pattern: /^\/owner\/notifications\/read$/, label: () => 'Alertas leídas' },
];

/** Devuelve la etiqueta del cambio si puede guardarse sin conexión; si no, null. */
export function queueLabel(method: string, path: string, body: unknown) {
  const rule = rules.find((item) => item.method === method && item.pattern.test(path));
  if (!rule) return null;
  const record = /^\/owner\/records\/(\w+)\//.exec(path)?.[1];
  if (record) return recordLabels[record] ?? 'Edición de registro';
  return rule.label((body ?? {}) as Record<string, unknown>);
}

/**
 * Los registros creados sin conexión usan identificadores negativos hasta subirse. Otros cambios
 * que dependan de ellos (pesar un animal nuevo, editarlo) deben esperar a la sincronización.
 */
export function referencesLocalRecord(path: string, body: unknown): boolean {
  if (/\/-\d+(\/|$)/.test(path)) return true;
  const visit = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(visit);
    if (value && typeof value === 'object')
      return Object.entries(value as Record<string, unknown>).some(
        ([key, item]) => (/id$/i.test(key) && typeof item === 'number' && item < 0) || visit(item),
      );
    return false;
  };
  return visit(body);
}
