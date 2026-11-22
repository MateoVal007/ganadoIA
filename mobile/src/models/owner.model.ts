export type OwnerData = {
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
  feedingRecords?: Array<Record<string, unknown>>;
  pendingInvitations: Array<Record<string, unknown>>;
  subscription: null | Record<string, unknown>;
};

export type AnimalInput = {
  earTag: string;
  sex: 'MALE' | 'FEMALE';
  breed: string;
  birthDate?: string;
  initialWeight?: number;
  zoneId?: number;
  estimatedValue?: number;
};

export type ProfileInput = {
  firstName: string;
  lastName: string;
  phone?: string;
  country?: string;
  profileImageData?: string;
};
