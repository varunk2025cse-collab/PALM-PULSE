import { withTransaction } from '../../database/transaction';
import { verifyFarmAccess } from '../../middleware/authorize';
import { ApiError } from '../../utils/ApiError';
import { recordAuditLog } from '../../utils/audit';
import { UserRole } from '../auth/auth.types';
import { findPalmById } from '../palms/palms.repository';
import {
  findObservationById,
  insertObservation,
  listAccessibleObservations,
  updateObservationById,
} from './observations.repository';

export async function createObservationService(
  userId: string,
  userRole: UserRole,
  input: {
    farmId: string;
    palmId?: string | null;
    observationType: string;
    symptoms: string[];
    notes?: string;
    location?: { type: 'Point'; coordinates: [number, number] };
    observedAt?: string;
    idempotencyKey: string;
    clientCreatedAt: string;
  }
) {
  await verifyFarmAccess(input.farmId, userId, userRole);

  return withTransaction(async (client) => {
    const { row, created } = await insertObservation(client, {
      farmId: input.farmId,
      palmId: input.palmId ?? null,
      reportedByUserId: userId,
      observationType: input.observationType,
      symptoms: input.symptoms,
      notes: input.notes,
      locationGeoJson: input.location ? JSON.stringify(input.location) : undefined,
      observedAt: input.observedAt ?? input.clientCreatedAt,
      idempotencyKey: input.idempotencyKey,
      clientCreatedAt: input.clientCreatedAt,
    });

    if (created) {
      await recordAuditLog(
        {
          actorUserId: userId,
          action: 'observation_created',
          entityType: 'observation',
          entityId: row.id,
          details: { farmId: row.farm_id, palmId: row.palm_id, observationType: row.observation_type },
        },
        client
      );
    }

    return { observation: row, created };
  });
}

export async function listObservationsService(
  userId: string,
  userRole: UserRole,
  filters: { farmId?: string; palmId?: string; observationType?: string },
  page: number,
  limit: number
) {
  if (filters.farmId) {
    await verifyFarmAccess(filters.farmId, userId, userRole);
  }
  if (filters.palmId) {
    const palm = await findPalmById(filters.palmId);
    if (!palm) throw new ApiError(404, 'NOT_FOUND', 'Palm not found');
    await verifyFarmAccess(palm.farm_id, userId, userRole);
  }
  return listAccessibleObservations(userId, userRole === 'system_admin', filters, limit, (page - 1) * limit);
}

export async function getObservationByIdService(observationId: string, userId: string, userRole: UserRole) {
  const obs = await findObservationById(observationId);
  if (!obs) {
    throw new ApiError(404, 'NOT_FOUND', 'Observation not found');
  }
  await verifyFarmAccess(obs.farm_id, userId, userRole);
  return obs;
}

export async function updateObservationService(
  observationId: string,
  userId: string,
  userRole: UserRole,
  updates: { symptoms?: string[]; notes?: string }
) {
  const obs = await findObservationById(observationId);
  if (!obs) {
    throw new ApiError(404, 'NOT_FOUND', 'Observation not found');
  }
  await verifyFarmAccess(obs.farm_id, userId, userRole);

  const isReporter = obs.reported_by_user_id === userId;
  const isPrivilegedReviewer = userRole === 'expert' || userRole === 'org_admin' || userRole === 'system_admin';
  if (!isReporter && !isPrivilegedReviewer) {
    throw new ApiError(403, 'FORBIDDEN', 'Only the original reporter, an expert, or an organization admin may edit this observation');
  }

  const updated = await updateObservationById(observationId, updates);
  await recordAuditLog({
    actorUserId: userId,
    action: 'observation_updated',
    entityType: 'observation',
    entityId: observationId,
  });
  return updated;
}
