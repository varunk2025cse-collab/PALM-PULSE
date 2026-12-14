import { PoolClient } from 'pg';
import { pool } from '../../database/pool';

export async function getCaseReviewDossierData(caseId: string) {
  const [observations, inspections, screening, assessments] = await Promise.all([
    pool.query(
      `SELECT id, palm_id, observation_type, symptoms, notes, observed_at
       FROM observations WHERE case_id = $1 ORDER BY observed_at DESC`,
      [caseId]
    ),
    pool.query(
      `SELECT id, inspector_user_id, checklist, findings, inspected_at
       FROM inspections WHERE case_id = $1 ORDER BY inspected_at DESC`,
      [caseId]
    ),
    pool.query(
      `SELECT id, priority, rule_engine_version, contributing_factors, missing_information, review_label, generated_at
       FROM screening_results WHERE case_id = $1 ORDER BY generated_at DESC`,
      [caseId]
    ),
    pool.query(
      `SELECT id, expert_user_id, assessment_notes, recommended_action, decision_reason, created_at
       FROM expert_assessments WHERE case_id = $1 ORDER BY created_at DESC`,
      [caseId]
    ),
  ]);

  return {
    observations: observations.rows,
    inspections: inspections.rows,
    screeningResults: screening.rows,
    expertAssessments: assessments.rows,
  };
}

export async function insertExpertAssessment(input: {
  caseId: string;
  expertUserId: string;
  assessmentNotes: string;
  recommendedAction?: string;
  decisionReason: string;
}) {
  const res = await pool.query(
    `INSERT INTO expert_assessments (case_id, expert_user_id, assessment_notes, recommended_action, decision_reason)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, case_id, expert_user_id, assessment_notes, recommended_action, decision_reason, created_at`,
    [
      input.caseId,
      input.expertUserId,
      input.assessmentNotes,
      input.recommendedAction ?? null,
      input.decisionReason,
    ]
  );
  return res.rows[0];
}

export async function findOfficerForAssignment(
  client: PoolClient,
  officerId: string
): Promise<{ id: string; role: string; is_active: boolean } | null> {
  const res = await client.query<{ id: string; role: string; is_active: boolean }>(
    `SELECT id, role, is_active FROM users WHERE id = $1 LIMIT 1`,
    [officerId]
  );
  return res.rows[0] ?? null;
}

export async function isOfficerActiveOrgMember(
  client: PoolClient,
  organizationId: string,
  officerId: string
): Promise<boolean> {
  const res = await client.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM organization_members
       WHERE organization_id = $1 AND user_id = $2 AND is_active = TRUE
     ) AS exists`,
    [organizationId, officerId]
  );
  return Boolean(res.rows[0]?.exists);
}

export async function assignCaseOfficer(
  client: PoolClient,
  input: { caseId: string; officerId: string; actorUserId: string; reason: string }
) {
  const res = await client.query(
    `UPDATE cases
     SET assigned_officer_id = $1,
         status = 'under_review',
         status_changed_by = $2,
         status_change_reason = $3
     WHERE id = $4
     RETURNING id, status, assigned_officer_id, updated_at`,
    [input.officerId, input.actorUserId, input.reason, input.caseId]
  );
  return res.rows[0];
}
