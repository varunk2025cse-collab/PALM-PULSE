import { NextFunction, Request, Response } from 'express';
import { pool } from '../database/pool';
import { UserRole } from '../modules/auth/auth.types';
import { ApiError } from '../utils/ApiError';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
}

export async function verifyOrganizationMembership(
  organizationId: string,
  userId: string,
  allowedMemberRoles?: Array<'farmer' | 'field_officer' | 'expert' | 'org_admin'>
): Promise<{ memberRole: string }> {
  const res = await pool.query<{ member_role: string; is_active: boolean }>(
    `SELECT member_role, is_active
     FROM organization_members
     WHERE organization_id = $1 AND user_id = $2
     LIMIT 1`,
    [organizationId, userId]
  );

  const membership = res.rows[0];
  if (!membership || !membership.is_active) {
    throw new ApiError(403, 'FORBIDDEN', 'Active organization membership required');
  }

  if (allowedMemberRoles && !allowedMemberRoles.includes(membership.member_role as any)) {
    throw new ApiError(403, 'FORBIDDEN', 'Insufficient organization role for this operation');
  }

  return { memberRole: membership.member_role };
}

export async function verifyFarmAccess(
  farmId: string,
  userId: string,
  userRole: UserRole
): Promise<{ id: string; owner_user_id: string; organization_id: string | null }> {
  const res = await pool.query<{ id: string; owner_user_id: string; organization_id: string | null }>(
    `SELECT id, owner_user_id, organization_id FROM farms WHERE id = $1 LIMIT 1`,
    [farmId]
  );

  const farm = res.rows[0];
  if (!farm) {
    throw new ApiError(404, 'NOT_FOUND', 'Farm not found');
  }

  if (userRole === 'system_admin') {
    return farm;
  }

  // Owner always has access to their own farm
  if (farm.owner_user_id === userId) {
    return farm;
  }

  // Independent farm (organization_id IS NULL): only owner has access
  if (!farm.organization_id) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this independent farm');
  }

  // Organization-managed farm: require active membership in that organization
  await verifyOrganizationMembership(farm.organization_id, userId);
  return farm;
}
