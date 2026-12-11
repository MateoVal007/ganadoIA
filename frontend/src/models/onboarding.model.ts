import { cleanStoredJson, storeSafely } from './registration-flow.model';

export const collaboratorRoles = [
  { value: 'CO_OWNER', label: 'Co-Propietario' },
  { value: 'VETERINARIAN', label: 'Veterinario' },
  { value: 'FIELD_COLLABORATOR', label: 'Colaborador de campo' },
  { value: 'PARTNER', label: 'Socio' },
] as const;

export const productionTypes = ['Engorde', 'Cría y engorde', 'Leche', 'Cría pura', 'Mixto'];

export const zoneTypes = [
  { value: 'GRAZING', label: 'Pastoreo' },
  { value: 'CORRAL', label: 'Corral' },
  { value: 'WATER', label: 'Agua' },
  { value: 'FEEDING', label: 'Alimentación' },
  { value: 'VETERINARY', label: 'Veterinaria' },
  { value: 'ISOLATION', label: 'Aislamiento' },
  { value: 'OTHER', label: 'Otro' },
] as const;

export const subdivisions: Record<string, string[]> = {
  Bolivia: [
    'Beni',
    'Chuquisaca',
    'Cochabamba',
    'La Paz',
    'Oruro',
    'Pando',
    'Potosí',
    'Santa Cruz',
    'Tarija',
  ],
  Argentina: [
    'Buenos Aires',
    'Catamarca',
    'Chaco',
    'Chubut',
    'Ciudad Autónoma de Buenos Aires',
    'Córdoba',
    'Corrientes',
    'Entre Ríos',
    'Formosa',
    'Jujuy',
    'La Pampa',
    'La Rioja',
    'Mendoza',
    'Misiones',
    'Neuquén',
    'Río Negro',
    'Salta',
    'San Juan',
    'San Luis',
    'Santa Cruz',
    'Santa Fe',
    'Santiago del Estero',
    'Tierra del Fuego',
    'Tucumán',
  ],
  México: [
    'Aguascalientes',
    'Baja California',
    'Baja California Sur',
    'Campeche',
    'Chiapas',
    'Chihuahua',
    'Ciudad de México',
    'Coahuila',
    'Colima',
    'Durango',
    'Estado de México',
    'Guanajuato',
    'Guerrero',
    'Hidalgo',
    'Jalisco',
    'Michoacán',
    'Morelos',
    'Nayarit',
    'Nuevo León',
    'Oaxaca',
    'Puebla',
    'Querétaro',
    'Quintana Roo',
    'San Luis Potosí',
    'Sinaloa',
    'Sonora',
    'Tabasco',
    'Tamaulipas',
    'Tlaxcala',
    'Veracruz',
    'Yucatán',
    'Zacatecas',
  ],
};

export const cattleBreeds = [
  'Aberdeen Angus',
  'Afrikander',
  'Ayrshire',
  'Beefmaster',
  'Belgian Blue',
  'Bonsmara',
  'Braford',
  'Brahman',
  'Brangus',
  'Brown Swiss (Pardo Suizo)',
  'Charolais',
  'Chianina',
  'Criollo Argentino',
  'Criollo Boliviano',
  'Criollo Mexicano',
  'Devon',
  'Dexter',
  'Fleckvieh',
  'Gelbvieh',
  'Girolando',
  'Gyr',
  'Guernsey',
  'Hereford',
  'Holando Argentino',
  'Holstein',
  'Indubrasil',
  'Jersey',
  'Limousin',
  'Marchigiana',
  'Montbéliarde',
  'Nelore',
  'Normando',
  'Piamontesa',
  'Red Angus',
  'Romagnola',
  'Salers',
  'Santa Gertrudis',
  'Senepol',
  'Shorthorn',
  'Simbrah',
  'Simmental',
  'Suiz-Bu',
  'Tabapuã',
  'Tuli',
  'Wagyu',
  'Cebú comercial',
  'Cruce mestizo',
  'Otra',
];

export interface ZoneEntry {
  id: string;
  name: string;
  zoneType: string;
  capacity?: number;
  description?: string;
}
export interface AnimalEntry {
  id: string;
  earTag: string;
  breed: string;
  sex: string;
  birthDate?: string;
  initialWeight?: number;
  zoneEntryId?: string;
  estimatedValue?: number;
}
export interface CollaboratorEntry {
  id: string;
  email: string;
  role: string;
}

export interface OnboardingDraft {
  profile?: { firstName: string; lastName: string; phone: string };
  organizationName: string;
  taxId: string;
  ranchName: string;
  country: string;
  department: string;
  city: string;
  surface: string;
  productionType: string;
  zones: ZoneEntry[];
  animals: AnimalEntry[];
  collaborators: CollaboratorEntry[];
}

const emptyDraft = (country: string): OnboardingDraft => ({
  organizationName: '',
  taxId: '',
  ranchName: '',
  country,
  department: '',
  city: '',
  surface: '',
  productionType: 'Engorde',
  zones: [],
  animals: [],
  collaborators: [],
});

export function restoreDraft(country: string): OnboardingDraft {
  try {
    const saved = JSON.parse(sessionStorage.getItem('onboardingDraft') ?? '{}') as Omit<
      Partial<OnboardingDraft>,
      'zones' | 'animals'
    > & {
      zones?: Array<Partial<ZoneEntry> & { zoneName?: string; corralName?: string }>;
      animals?: Array<Partial<AnimalEntry> & { tag?: string }>;
    };
    const zones = Array.isArray(saved.zones)
      ? saved.zones.flatMap((zone) => {
          if (zone.name && zone.zoneType) return [zone as ZoneEntry];
          return [
            ...(zone.zoneName
              ? [{ id: crypto.randomUUID(), name: zone.zoneName, zoneType: 'OTHER' }]
              : []),
            ...(zone.corralName
              ? [{ id: crypto.randomUUID(), name: zone.corralName, zoneType: 'CORRAL' }]
              : []),
          ];
        })
      : [];
    const animals = Array.isArray(saved.animals)
      ? saved.animals.flatMap((animal) => {
          if (animal.earTag) return [animal as AnimalEntry];
          return animal.tag && animal.breed && animal.sex
            ? [
                {
                  id: animal.id ?? crypto.randomUUID(),
                  earTag: animal.tag,
                  breed: animal.breed,
                  sex: animal.sex,
                },
              ]
            : [];
        })
      : [];
    return {
      ...emptyDraft(country),
      ...saved,
      country,
      department: saved.department ?? saved.city ?? '',
      city: saved.department ? (saved.city ?? '') : '',
      zones,
      animals,
      collaborators: Array.isArray(saved.collaborators) ? saved.collaborators : [],
    };
  } catch {
    return emptyDraft(country);
  }
}

export const saveDraft = (draft: OnboardingDraft) =>
  storeSafely('onboardingDraft', JSON.stringify(cleanStoredJson(draft)));
export const clearDraft = () => sessionStorage.removeItem('onboardingDraft');
