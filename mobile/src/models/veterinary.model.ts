export type VaccinationInput = {
  ranchId: number;
  animalId: number;
  vaccineName: string;
  applicationDate: string;
  dose: number;
  nextDoseDate?: string;
  route?: string;
  observations?: string;
};

export type TreatmentInput = {
  ranchId: number;
  animalId: number;
  treatmentNames: string[];
  description?: string;
  startDate: string;
  endDate?: string;
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  observations?: string;
};
