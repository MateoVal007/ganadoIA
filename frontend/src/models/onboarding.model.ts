export const collaboratorRoles = [
  { value: 'CO_OWNER', label: 'Co-Propietario' },
  { value: 'VETERINARIAN', label: 'Veterinario' },
  { value: 'FIELD_COLLABORATOR', label: 'Colaborador de campo' },
  { value: 'PARTNER', label: 'Socio' },
] as const;

export const productionTypes = ['Engorde', 'Cría y engorde', 'Leche', 'Cría pura', 'Mixto'];

export interface OnboardingDraft {
  organizationName: string;
  taxId: string;
  ranchName: string;
  country: string;
  city: string;
  surface: string;
  productionType: string;
  zoneName: string;
  corralName: string;
  animalTag: string;
  animalBreed: string;
  animalSex: string;
  collaboratorEmail: string;
  collaboratorRole: string;
}
