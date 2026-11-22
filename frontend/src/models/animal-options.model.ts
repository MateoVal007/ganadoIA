import type { OwnerData } from './owner-dashboard.model';
import { text } from '../utils/owner-format';

export const animalOptions = (data: OwnerData) =>
  data.animals.map((a) => ({
    value: text(a.id),
    label: `${text(a.code)} · Caravana ${text(a.earTag)}`,
  }));
