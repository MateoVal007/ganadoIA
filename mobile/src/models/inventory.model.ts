export type InventoryCategory = 'FOOD' | 'MEDICATION' | 'VACCINE' | 'TOOL' | 'SUPPLY' | 'OTHER';

export type InventoryInput = {
  ranchId: number;
  code: string;
  name: string;
  category: InventoryCategory;
  customCategory?: string;
  unit: string;
  quantity: number;
  minimumStock?: number;
  unitCost?: number;
  description?: string;
};
