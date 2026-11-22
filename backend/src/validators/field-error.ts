import { z } from 'zod';

// Mensajes de Zod en español para los casos que no tienen una traducción propia abajo.
z.config(z.locales.es());

const fieldLabels: Record<string, string> = {
  amount: 'El monto',
  applicationDate: 'La fecha de aplicación',
  birthDate: 'La fecha de nacimiento',
  breed: 'La raza',
  capacity: 'La capacidad',
  category: 'La categoría',
  code: 'El código',
  customCategory: 'La categoría personalizada',
  dailyQuantity: 'La ración diaria',
  date: 'La fecha',
  description: 'La descripción',
  dose: 'La dosis',
  earTag: 'La caravana',
  email: 'El correo',
  endDate: 'La fecha final',
  estimatedValue: 'El valor estimado',
  firstName: 'El nombre',
  initialWeight: 'El peso inicial',
  lastName: 'El apellido',
  minimumStock: 'El stock mínimo',
  name: 'El nombre',
  nextDoseDate: 'La próxima dosis',
  password: 'La contraseña',
  phone: 'El teléfono',
  quantity: 'La cantidad',
  startDate: 'La fecha inicial',
  surface: 'La superficie',
  unit: 'La unidad',
  unitCost: 'El costo unitario',
  weight: 'El peso',
};

export function friendlyIssue(issue: z.core.$ZodIssue) {
  if (issue.code === 'custom') return issue.message;
  const key = [...issue.path].reverse().find((part) => typeof part === 'string');
  const label = key ? fieldLabels[key] : undefined;
  if (!label) return issue.message;
  const o = label.startsWith('La ') ? 'a' : 'o';
  if (issue.code === 'too_small' && issue.origin === 'number') {
    const minimum = Number(issue.minimum);
    if (minimum === 0)
      return issue.inclusive
        ? `${label} no puede ser negativ${o}.`
        : `${label} debe ser mayor a 0.`;
    return `${label} debe ser ${issue.inclusive ? 'mayor o igual a' : 'mayor a'} ${minimum}.`;
  }
  if (issue.code === 'too_big' && issue.origin === 'number')
    return `${label} no puede ser mayor a ${Number(issue.maximum)}.`;
  if (issue.code === 'too_small' && issue.origin === 'string' && Number(issue.minimum) <= 1)
    return `${label} es obligatori${o}.`;
  if (issue.code === 'too_small' && issue.origin === 'string')
    return `${label} debe tener al menos ${Number(issue.minimum)} caracteres.`;
  if (issue.code === 'too_big' && issue.origin === 'string')
    return `${label} no puede superar ${Number(issue.maximum)} caracteres.`;
  if (issue.code === 'invalid_type')
    return /undefined|indefinido/.test(issue.message)
      ? `${label} es obligatori${o}.`
      : `${label} tiene un formato no válido.`;
  return `${label}: ${issue.message}`;
}
