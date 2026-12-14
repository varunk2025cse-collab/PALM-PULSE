import { pool } from '../../database/pool';
import { withTransaction } from '../../database/transaction';
import { ApiError } from '../../utils/ApiError';
import { recordAuditLog } from '../../utils/audit';
import { UserRole } from '../auth/auth.types';
import { getCaseByIdService } from '../cases/cases.service';

export async function createInspectionService(
  caseId: string,
  userId: string,
  userRole: UserRole,
  input: {
    checklist: Record<string, unknown>;
    findings: string;
    location?: { type: 'Point'; coordinates: [number, number] };
    inspectedAt: string;
    idempotencyKey: string;
    clientCreatedAt: string;
  }
) {
  if (userRole === 'farmer') {
    throw new ApiError(403, 'FORBIDDEN', 'Farmers cannot submit field officer inspections');
  }
  await getCaseByIdService(caseId, userId, userRole);

  return withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO inspections (
         case_id, inspector_user_id, checklist, findings, location,
         inspected_at, idempotency_key, client_created_at
       )
       VALUES (
         $1, $2, $3::jsonb, $4,
         CASE WHEN $5::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($5), 4326)::geography ELSE NULL END,
         $6, $7, $8
       )
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id, case_id, inspector_user_id, checklist, findings,
                 ST_AsGeoJSON(location)::json AS location_geojson, inspected_at,
                 idempotency_key, client_created_at, synced_at, created_at`,
      [
        caseId,
        userId,
        JSON.stringify(input.checklist),
        input.findings,
        input.location ? JSON.stringify(input.location) : null,
        input.inspectedAt,
        input.idempotencyKey,
        input.clientCreatedAt,
      ]
    );

    if (res.rows[0]) {
      await recordAuditLog(
        {
          actorUserId: userId,
          action: 'inspection_submitted',
          entityType: 'inspection',
          entityId: res.rows[0].id,
          details: { caseId },
        },
        client
      );
      return { inspection: res.rows[0], created: true };
    }

    const existing = await client.query(
      `SELECT id, case_id, inspector_user_id, checklist, findings,
              ST_AsGeoJSON(location)::json AS location_geojson, inspected_at,
              idempotency_key, client_created_at, synced_at, created_at
       FROM inspections WHERE idempotency_key = $1 LIMIT 1`,
      [input.idempotencyKey]
    );
    return { inspection: existing.rows[0], created: false };
  });
}

export async function listCaseInspectionsService(caseId: string, userId: string, userRole: UserRole) {
  await getCaseByIdService(caseId, userId, userRole);
  const res = await pool.query(
    `SELECT id, case_id, inspector_user_id, checklist, findings,
            ST_AsGeoJSON(location)::json AS location_geojson, inspected_at, created_at
     FROM inspections WHERE case_id = $1 ORDER BY inspected_at DESC`,
    [caseId]
  );
  return res.rows;
}

export async function getInspectionByIdService(inspectionId: string, userId: string, userRole: UserRole) {
  const res = await pool.query(
    `SELECT id, case_id, inspector_user_id, checklist, findings,
            ST_AsGeoJSON(location)::json AS location_geojson, inspected_at, created_at
     FROM inspections WHERE id = $1 LIMIT 1`,
    [inspectionId]
  );
  const inspection = res.rows[0];
  if (!inspection) throw new ApiError(404, 'NOT_FOUND', 'Inspection not found');
  await getCaseByIdService(inspection.case_id, userId, userRole);
  return inspection;
}
