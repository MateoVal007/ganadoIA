import { text, translatedText } from '../utils/owner-format';

export type CattleRange = [min: string, max: string];

const emptyCattleRange: CattleRange = ['', ''];

export const emptyCattleFilters = {
  age: emptyCattleRange,
  weight: emptyCattleRange,
  estimatedValue: emptyCattleRange,
  zone: '',
  feedingPlan: '',
  healthStatus: '',
};

const cattleCategories = [
  { key: 'zone', label: 'Zona', all: 'Todas las zonas', missing: 'Sin zona' },
  { key: 'feedingPlan', label: 'Alimentación', all: 'Todos los planes', missing: 'Sin plan' },
  {
    key: 'healthStatus',
    label: 'Condición',
    all: 'Todas las condiciones',
    missing: 'Sin condición',
  },
] as const;

const cattleCategoryValue = (value: unknown) => {
  const label = text(value, '').trim();
  return label ? `value:${label}` : 'missing';
};

export const cattleNumber = (value: unknown) => {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

export function cattleAge(birthDate: unknown, today: string) {
  if (typeof birthDate !== 'string') return null;
  const birth = birthDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || birth > today) return null;
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return years - (today.slice(5) < birth.slice(5) ? 1 : 0);
}

function parseCattleRange(range: CattleRange, integer: boolean) {
  const pattern = integer ? /^\d+$/ : /^\d+(?:[.,]\d+)?$/;
  const [left, right] = range.map((value) => value.trim());
  const parse = (value: string) =>
    value && pattern.test(value) ? cattleNumber(value.replace(',', '.')) : null;
  const min = parse(left);
  const max = parse(right);
  if ((left && min === null) || (right && max === null))
    return {
      min,
      max,
      error: integer ? 'Ingresa años enteros desde 0.' : 'Ingresa números desde 0.',
    };
  if (min !== null && max !== null && min > max)
    return { min, max, error: 'El máximo debe ser igual o mayor que el mínimo.' };
  return { min, max, error: '' };
}

export function filterCattle(
  animals: Record<string, unknown>[],
  criteria: { search: string; sex: string; breed: string; filters: typeof emptyCattleFilters },
  today: string,
  currency: string,
) {
  const { search, sex, breed, filters } = criteria;
  const quantities = [
    { key: 'age', label: 'Edad (años)', integer: true },
    { key: 'weight', label: 'Peso (kg)', integer: false },
    { key: 'estimatedValue', label: `Valor estimado (${currency})`, integer: false },
  ] as const;
  const ranges = quantities.map((field) => ({
    ...field,
    ...parseCattleRange(filters[field.key], field.integer),
  }));
  const categories = cattleCategories.map((field) => {
    const options = new Map<string, string>();
    for (const animal of animals) {
      const value = animal[field.key];
      const option = cattleCategoryValue(value);
      if (options.has(option)) continue;
      options.set(
        option,
        option === 'missing'
          ? field.missing
          : field.key === 'healthStatus'
            ? translatedText(value)
            : text(value),
      );
    }
    return {
      ...field,
      options: [...options].sort((left, right) => left[1].localeCompare(right[1], 'es')),
    };
  });
  const query = search.trim().toLowerCase();
  const hasFilters =
    Boolean(query) ||
    sex !== 'ALL' ||
    breed !== 'ALL' ||
    cattleCategories.some(({ key }) => Boolean(filters[key])) ||
    quantities.some(({ key }) => filters[key].some((bound) => bound.trim()));
  const list = animals.filter(
    (animal) =>
      (sex === 'ALL' || animal.sex === sex) &&
      (breed === 'ALL' || animal.breed === breed) &&
      Object.values(animal).join(' ').toLowerCase().includes(query) &&
      categories.every(
        ({ key }) => !filters[key] || filters[key] === cattleCategoryValue(animal[key]),
      ) &&
      ranges.every(({ key, min, max, error }) => {
        if (error || (min === null && max === null)) return true;
        const value =
          key === 'age' ? cattleAge(animal.birthDate, today) : cattleNumber(animal[key]);
        return value !== null && (min === null || value >= min) && (max === null || value <= max);
      }),
  );
  return { list, categories, ranges, hasFilters };
}
