const limitLabels: Record<string, [string, string, string]> = {
  ANIMALS: ['animal', 'animales', 'Animales sin límite'],
  MEMBERS: ['colaborador', 'colaboradores', 'Colaboradores sin límite'],
  RANCHES: ['rancho', 'ranchos', 'Ranchos sin límite'],
  AI_QUERIES: ['consulta IA al mes', 'consultas IA al mes', 'Chat IA sin límite'],
};

/** Convierte los límites del plan (ANIMALS: 200) en texto legible (200 animales). */
export function describeLimits(limits: unknown) {
  const parsed = (typeof limits === 'string' ? JSON.parse(limits) : (limits ?? {})) as Record<
    string,
    unknown
  >;
  return ['MEMBERS', 'RANCHES', 'ANIMALS', 'AI_QUERIES']
    .filter((key) => key in parsed)
    .map((key) => {
      const value = Number(parsed[key]);
      const label = limitLabels[key]!;
      if (value < 0) return label[2];
      return `${value.toLocaleString('es')} ${value === 1 ? label[0] : label[1]}`;
    });
}

export const usdPrice = (value: unknown) =>
  new Intl.NumberFormat('es', { style: 'currency', currency: 'USD' }).format(Number(value) || 0);
