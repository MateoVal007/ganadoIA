import type { RequestHandler } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { AppError } from '../../middleware/error-handler.js';
import { billingRepository } from './billing.repository.js';

export const OWNER_LOCKED_CODE = 'SUBSCRIPTION_EXPIRED';
export const MEMBER_LOCKED_CODE = 'SUBSCRIPTION_EXPIRED_MEMBER';

export const OWNER_LOCKED_MESSAGE =
  'Tu suscripción venció. Renueva el pago para volver a usar GanadoIA.';
export const MEMBER_LOCKED_MESSAGE =
  'La suscripción del rancho venció. Podrás ingresar cuando el propietario renueve el pago.';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      lockedOrganizationIds?: number[];
    }
  }
}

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

const requestedRanchId = (request: Parameters<RequestHandler>[0]) => {
  const body = request.body as Record<string, unknown> | undefined;
  const value = Number(body?.ranchId ?? request.query.ranchId);
  return Number.isInteger(value) && value > 0 ? value : null;
};

/** Se monta después de authenticate en las rutas que operan sobre los datos del rancho. */
export const requireActiveSubscription: RequestHandler = asyncHandler(
  async (request, _response, next) => {
    const state = await subscriptionAccess.state(Number(request.auth?.sub));
    if (state.ownerLocked) throw new AppError(402, OWNER_LOCKED_MESSAGE, OWNER_LOCKED_CODE);
    if (state.memberLocked) throw new AppError(403, MEMBER_LOCKED_MESSAGE, MEMBER_LOCKED_CODE);
    if (state.lockedOrganizationIds.length) {
      const ranchId = requestedRanchId(request);
      const organizationId = ranchId ? await billingRepository.ranchOrganization(ranchId) : null;
      if (organizationId && state.lockedOrganizationIds.includes(organizationId))
        throw new AppError(403, MEMBER_LOCKED_MESSAGE, MEMBER_LOCKED_CODE);
    }
    request.lockedOrganizationIds = state.lockedOrganizationIds;
    next();
  },
);
