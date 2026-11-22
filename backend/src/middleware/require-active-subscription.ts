import type { RequestHandler } from 'express';
import { billingRepository } from '../models/billing.model.js';
import {
  MEMBER_LOCKED_CODE,
  MEMBER_LOCKED_MESSAGE,
  OWNER_LOCKED_CODE,
  OWNER_LOCKED_MESSAGE,
  subscriptionAccess,
} from '../services/subscription-access.service.js';
import { asyncHandler } from './async-handler.js';
import { AppError } from '../errors/app-error.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      lockedOrganizationIds?: number[];
    }
  }
}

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
