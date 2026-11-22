import { platformAdminRepository } from '../models/platform-admin.model.js';
import type { AdminPlan } from '../validators/platform-admin.schemas.js';
import { billingService } from './billing.service.js';

/** El plan ya quedó guardado: si Stripe falla se avisa en el mensaje en lugar de revertirlo. */
async function syncWithStripe<T extends { message: string }>(
  result: T,
  id: number,
  previousCode?: string | null,
) {
  try {
    if (!(await billingService.syncPlan(id, previousCode))) return result;
    return { ...result, message: `${result.message} Catálogo de Stripe actualizado.` };
  } catch (error) {
    console.error('No se pudo sincronizar el plan con Stripe:', error);
    return {
      ...result,
      message: `${result.message} Pero Stripe no respondió: guárdalo de nuevo para actualizar el catálogo.`,
    };
  }
}

export const planCatalogService = {
  async save(userId: number, id: number | null, input: AdminPlan) {
    const saved = await platformAdminRepository.savePlan(userId, id, input);
    return syncWithStripe(saved, saved.id, id === null ? undefined : saved.previousCode);
  },
  async restore(userId: number, id: number) {
    const restored = await platformAdminRepository.restorePlan(userId, id);
    return syncWithStripe(restored, id);
  },
  async archive(userId: number, id: number) {
    const archived = await platformAdminRepository.archivePlan(userId, id);
    return syncWithStripe(archived, id, archived.code);
  },
};
