import { readCattleWorkbook } from '../../../shared/cattle-workbook';
import type { AnimalEntry, OnboardingDraft } from '../models/onboarding.model';
import { validateBirthDate } from './birth-date';
import { validateAnimal } from './onboarding-validation';

/** Valida el lote entero antes de devolverlo; un error no importa filas parciales. */
export function importOnboardingAnimals(name: string, bytes: Uint8Array, draft: OnboardingDraft) {
  const zones = draft.zones.map((zone, index) => ({ id: index + 1, name: zone.name }));
  const rows = readCattleWorkbook(name, bytes, zones, validateBirthDate);
  if (draft.animals.length + rows.length > 1000)
    throw new Error('El registro inicial permite hasta 1.000 animales.');
  const animals: AnimalEntry[] = [...draft.animals];
  for (const [index, row] of rows.entries()) {
    const entry: AnimalEntry = {
      ...row,
      id: crypto.randomUUID(),
      sex: row.sex === 'MALE' ? 'Macho' : 'Hembra',
      zoneEntryId: row.zoneId ? draft.zones[row.zoneId - 1]?.id : undefined,
    };
    const form = new FormData();
    for (const [key, value] of Object.entries(entry))
      if (value !== undefined) form.set(key, String(value));
    const error = Object.values(validateAnimal(form, animals)).find(Boolean);
    if (error) throw new Error(`Fila ${index + 2}: ${error}`);
    animals.push(entry);
  }
  for (const zone of draft.zones)
    if (
      zone.capacity &&
      animals.filter((animal) => animal.zoneEntryId === zone.id).length > zone.capacity
    )
      throw new Error(`El lote supera la capacidad de ${zone.name} (${zone.capacity}).`);
  return animals;
}
