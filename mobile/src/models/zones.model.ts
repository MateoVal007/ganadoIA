export type ZoneType =
  'WATER' | 'FEEDING' | 'CORRAL' | 'GRAZING' | 'VETERINARY' | 'ISOLATION' | 'OTHER';

export type ZoneInput = {
  name: string;
  zoneType: ZoneType;
  capacity?: number;
  description?: string;
};
