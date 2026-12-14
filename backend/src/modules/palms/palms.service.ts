import { verifyFarmAccess } from '../../middleware/authorize';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../auth/auth.types';
import { findPalmById, insertPalm, listPalmsByFarm, updatePalmById } from './palms.repository';

export async function createPalmService(
  farmId: string,
  userId: string,
  userRole: UserRole,
  input: {
    palmTag: string;
    variety?: string;
    plantedYear?: number;
    location?: { type: 'Point'; coordinates: [number, number] };
    healthStatus: string;
  }
) {
  await verifyFarmAccess(farmId, userId, userRole);
  return insertPalm({
    farmId,
    palmTag: input.palmTag,
    variety: input.variety,
    plantedYear: input.plantedYear,
    locationGeoJson: input.location ? JSON.stringify(input.location) : undefined,
    healthStatus: input.healthStatus,
  });
}

export async function listPalmsService(
  farmId: string,
  userId: string,
  userRole: UserRole,
  page: number,
  limit: number
) {
  await verifyFarmAccess(farmId, userId, userRole);
  return listPalmsByFarm(farmId, limit, (page - 1) * limit);
}

export async function getPalmByIdService(palmId: string, userId: string, userRole: UserRole) {
  const palm = await findPalmById(palmId);
  if (!palm) {
    throw new ApiError(404, 'NOT_FOUND', 'Palm not found');
  }
  await verifyFarmAccess(palm.farm_id, userId, userRole);
  return palm;
}

export async function updatePalmService(
  palmId: string,
  userId: string,
  userRole: UserRole,
  input: {
    palmTag?: string;
    variety?: string;
    plantedYear?: number;
    location?: { type: 'Point'; coordinates: [number, number] };
    healthStatus?: string;
  }
) {
  const palm = await findPalmById(palmId);
  if (!palm) {
    throw new ApiError(404, 'NOT_FOUND', 'Palm not found');
  }
  await verifyFarmAccess(palm.farm_id, userId, userRole);
  return updatePalmById(palmId, {
    palmTag: input.palmTag,
    variety: input.variety,
    plantedYear: input.plantedYear,
    locationGeoJson: input.location ? JSON.stringify(input.location) : undefined,
    healthStatus: input.healthStatus,
  });
}
