import { verifyFarmAccess, verifyOrganizationMembership } from '../../middleware/authorize';
import { UserRole } from '../auth/auth.types';
import { findFarmById, insertFarm, listAccessibleFarms, updateFarmById } from './farms.repository';

export async function createFarmService(
  userId: string,
  userRole: UserRole,
  input: {
    name: string;
    organizationId?: string | null;
    village?: string;
    district: string;
    location?: { type: 'Point'; coordinates: [number, number] };
    areaHectares?: number;
  }
) {
  const orgId = input.organizationId ?? null;
  if (orgId && userRole !== 'system_admin') {
    await verifyOrganizationMembership(orgId, userId);
  }

  return insertFarm({
    ownerUserId: userId,
    organizationId: orgId,
    name: input.name,
    village: input.village,
    district: input.district,
    locationGeoJson: input.location ? JSON.stringify(input.location) : undefined,
    areaHectares: input.areaHectares,
  });
}

export async function listFarmsService(userId: string, userRole: UserRole, page: number, limit: number) {
  const offset = (page - 1) * limit;
  return listAccessibleFarms(userId, userRole === 'system_admin', limit, offset);
}

export async function getFarmByIdService(farmId: string, userId: string, userRole: UserRole) {
  await verifyFarmAccess(farmId, userId, userRole);
  return findFarmById(farmId);
}

export async function updateFarmService(
  farmId: string,
  userId: string,
  userRole: UserRole,
  input: {
    name?: string;
    village?: string;
    district?: string;
    location?: { type: 'Point'; coordinates: [number, number] };
    areaHectares?: number;
  }
) {
  await verifyFarmAccess(farmId, userId, userRole);
  return updateFarmById(farmId, {
    name: input.name,
    village: input.village,
    district: input.district,
    locationGeoJson: input.location ? JSON.stringify(input.location) : undefined,
    areaHectares: input.areaHectares,
  });
}
