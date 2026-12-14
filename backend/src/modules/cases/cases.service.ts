import { pool } from '../../database/pool';
import { withTransaction } from '../../database/transaction';
import { verifyFarmAccess } from '../../middleware/authorize';
import { ApiError } from '../../utils/ApiError';
import { recordAuditLog } from '../../utils/audit';
import { UserRole } from '../auth/auth.types';
import { runAndSaveScreening } from '../screening/screening.service';

export async function createCaseService(
  userId: string,
  userRole: UserRole,
  input: {
    farmId: string;
    palmId?: string | null;
    priority: string;
    suspectedCondition?: string;
    initialObservationId?: string;
  }
) {
  const farm = await verifyFarmAccess(input.farmId, userId, userRole);

  return withTransaction(async (client) => {
    if (input.palmId) {
      const dup = await client.query(
        `SELECT id FROM cases
         WHERE farm_id = $1 AND palm_id = $2 AND status IN ('suspected', 'under_review')
         LIMIT 1`,
        [input.farmId, input.palmId]
      );
      if (dup.rows[0]) {
        throw new ApiError(409, 'CONFLICT', 'An active case already exists for this palm');
      }
    }

    const res = await client.query(
      `INSERT INTO cases (farm_id, palm_id, organization_id, opened_by_user_id, status, priority, suspected_condition)
       VALUES ($1, $2, $3, $4, 'suspected', $5, $6)
       RETURNING id, farm_id, palm_id, organization_id, opened_by_user_id, assigned_officer_id,
                 status, priority, suspected_condition, created_at, updated_at`,
      [
        input.farmId,
        input.palmId ?? null,
        farm.organization_id,
        userId,
        input.priority,
        input.suspectedCondition ?? null,
      ]
    );
    const createdCase = res.rows[0];

    if (input.initialObservationId) {
      const obsRes = await client.query(
        `UPDATE observations SET case_id = $1 WHERE id = $2 AND farm_id = $3
         RETURNING id, symptoms, palm_id, location`,
        [createdCase.id, input.initialObservationId, input.farmId]
      );
      if (!obsRes.rows[0]) {
        throw new ApiError(400, 'INVALID_INPUT', 'Initial observation not found on this farm');
      }
      const obs = obsRes.rows[0];
      await runAndSaveScreening(
        {
          observationId: obs.id,
          caseId: createdCase.id,
          symptoms: Array.isArray(obs.symptoms) ? obs.symptoms : [],
          hasPalmId: Boolean(obs.palm_id),
          hasLocation: Boolean(obs.location),
          hasMedia: false,
          recentObservationCount: 1,
          actorUserId: userId,
        },
        client
      );
    }

    await recordAuditLog(
      {
        actorUserId: userId,
        action: 'case_created',
        entityType: 'case',
        entityId: createdCase.id,
        details: { farmId: createdCase.farm_id, palmId: createdCase.palm_id },
      },
      client
    );

    return createdCase;
  });
}

export async function listCasesService(
  userId: string,
  userRole: UserRole,
  status: string | undefined,
  page: number,
  limit: number
) {
  const offset = (page - 1) * limit;
  const res = await pool.query(
    `SELECT c.id, c.farm_id, c.palm_id, c.organization_id, c.opened_by_user_id, c.assigned_officer_id,
            c.status, c.priority, c.suspected_condition, c.confirmed_by, c.confirmed_at, c.created_at, c.updated_at
     FROM cases c
     INNER JOIN farms f ON f.id = c.farm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND ($3::text IS NULL OR c.status = $3)
     ORDER BY c.created_at DESC
     LIMIT $4 OFFSET $5`,
    [userId, userRole === 'system_admin', status ?? null, limit, offset]
  );
  return res.rows;
}

export async function getCaseByIdService(caseId: string, userId: string, userRole: UserRole) {
  const res = await pool.query(
    `SELECT id, farm_id, palm_id, organization_id, opened_by_user_id, assigned_officer_id,
            status, priority, suspected_condition, confirmed_by, confirmed_at, confirmation_notes,
            closed_at, created_at, updated_at
     FROM cases WHERE id = $1 LIMIT 1`,
    [caseId]
  );
  const found = res.rows[0];
  if (!found) throw new ApiError(404, 'NOT_FOUND', 'Case not found');
  await verifyFarmAccess(found.farm_id, userId, userRole);
  return found;
}

export async function updateCaseStatusService(
  caseId: string,
  userId: string,
  userRole: UserRole,
  input: { status: 'under_review' | 'confirmed' | 'ruled_out' | 'closed'; reason: string; confirmationNotes?: string }
) {
  const existing = await getCaseByIdService(caseId, userId, userRole);

  if ((input.status === 'confirmed' || input.status === 'ruled_out') && userRole !== 'expert' && userRole !== 'system_admin') {
    throw new ApiError(403, 'FORBIDDEN', 'Only an authorized agricultural expert can confirm or rule out a case');
  }

  if (input.status === 'under_review' && userRole === 'farmer') {
    throw new ApiError(403, 'FORBIDDEN', 'Farmers cannot move a case to under_review');
  }

  const isConfirmed = input.status === 'confirmed';
  const isClosed = input.status === 'closed';

  try {
    const res = await pool.query(
      `UPDATE cases
       SET status = $1,
           status_changed_by = $2,
           status_change_reason = $3,
           confirmed_by = CASE WHEN $4::boolean THEN $2 ELSE confirmed_by END,
           confirmed_at = CASE WHEN $4::boolean THEN NOW() ELSE confirmed_at END,
           confirmation_notes = COALESCE($5, confirmation_notes),
           closed_at = CASE WHEN $6::boolean THEN NOW() ELSE closed_at END
       WHERE id = $7 AND status = $8
       RETURNING id, farm_id, palm_id, status, confirmed_by, confirmed_at, closed_at, updated_at`,
      [
        input.status,
        userId,
        input.reason,
        isConfirmed,
        input.confirmationNotes ?? null,
        isClosed,
        caseId,
        existing.status,
      ]
    );
    return res.rows[0];
  } catch (err) {
    if (err instanceof Error && err.message.includes('Invalid case status transition')) {
      throw new ApiError(400, 'INVALID_TRANSITION', err.message);
    }
    throw err;
  }
}

export async function linkObservationToCaseService(
  caseId: string,
  observationId: string,
  userId: string,
  userRole: UserRole
) {
  const foundCase = await getCaseByIdService(caseId, userId, userRole);
  const res = await pool.query(
    `UPDATE observations SET case_id = $1 WHERE id = $2 AND farm_id = $3
     RETURNING id, farm_id, palm_id, case_id`,
    [caseId, observationId, foundCase.farm_id]
  );
  if (!res.rows[0]) {
    throw new ApiError(400, 'INVALID_INPUT', 'Observation not found on this case farm');
  }
  return res.rows[0];
}
