import { billingRepository } from '../models/billing.model.js';

export const OWNER_LOCKED_CODE = 'SUBSCRIPTION_EXPIRED';
export const MEMBER_LOCKED_CODE = 'SUBSCRIPTION_EXPIRED_MEMBER';

export const OWNER_LOCKED_MESSAGE =
  'Tu suscripción venció. Renueva el pago para volver a usar GanadoIA.';
export const MEMBER_LOCKED_MESSAGE =
  'La suscripción del rancho venció. Podrás ingresar cuando el propietario renueve el pago.';

export const subscriptionAccess = {
  /**
   * El propietario queda bloqueado si su organización venció. Un colaborador solo queda bloqueado
   * si todas las organizaciones a las que pertenece vencieron; si no, se ocultan las vencidas.
   */
  async state(userId: number) {
    const organizations = await billingRepository.accessByUser(userId);
    const owned = organizations.find((organization) => organization.isOwner) ?? null;
    const memberships = organizations.filter((organization) => !organization.isOwner);
    return {
      ownedOrganization: owned,
      ownerLocked: Boolean(owned?.locked),
      memberLocked:
        !owned &&
        memberships.length > 0 &&
        memberships.every((organization) => organization.locked),
      lockedOrganizationIds: organizations
        .filter((organization) => organization.locked)
        .map((organization) => organization.organizationId),
    };
  },
};
