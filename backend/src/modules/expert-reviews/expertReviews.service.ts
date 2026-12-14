import { withTransaction } from '../../database/transaction';
import { ApiError } from '../../utils/ApiError';
import { recordAuditLog } from '../../utils/audit';
import { UserRole } from '../auth/auth.types';
import { getCaseByIdService } from '../cases/cases.service';
import {
  assignCaseOfficer,
  findOfficerForAssignment,
  getCaseReviewDossierData,
  insertExpertAssessment,
  isOfficerActiveOrgMember,
} from './expertReviews.repository';

export async function getCaseReviewService(caseId: string, userId: string, userRole: UserRole) {
  const foundCase = await getCaseByIdService(caseId, userId, userRole);
  const dossier = await getCaseReviewDossierData(caseId);
  return { case: foundCase, ...dossier };
}

export async function submitExpertAssessmentService(
  caseId: string,
  userId: string,
  userRole: UserRole,
  input: { assessmentNotes: string; recommendedAction?: string; decisionReason: string }
) {
  await getCaseByIdService(caseId, userId, userRole);
  const assessment = await insertExpertAssessment({
    caseId,
    expertUserId: userId,
    assessmentNotes: input.assessmentNotes,
    recommendedAction: input.recommendedAction,
    decisionReason: input.decisionReason,
  });

  await recordAuditLog({
    actorUserId: userId,
    action: 'expert_assessment_submitted',
    entityType: 'expert_assessment',
    entityId: assessment.id,
    details: { caseId, decisionReason: input.decisionReason },
  });

  return assessment;
}

export async function requestInspectionService(
  caseId: string,
  userId: string,
  userRole: UserRole,
  input: { assignedOfficerId: string; reason: string }
) {
  const foundCase = await getCaseByIdService(caseId, userId, userRole);
  if (foundCase.status !== 'suspected') {
    throw new ApiError(400, 'INVALID_TRANSITION', 'Inspection can only be requested from suspected status');
  }

  return withTransaction(async (client) => {
    const officer = await findOfficerForAssignment(client, input.assignedOfficerId);
    if (!officer || !officer.is_active) {
      throw new ApiError(400, 'INVALID_OFFICER', 'Assigned officer not found or inactive');
    }
    if (officer.role !== 'field_officer' && officer.role !== 'expert') {
      throw new ApiError(400, 'INVALID_OFFICER_ROLE', 'Assigned user must have field_officer or expert role');
    }
    if (foundCase.organization_id) {
      const isMember = await isOfficerActiveOrgMember(client, foundCase.organization_id, input.assignedOfficerId);
      if (!isMember) {
        throw new ApiError(403, 'FORBIDDEN', 'Assigned officer is not an active member of this organization');
      }
    }

    const updated = await assignCaseOfficer(client, {
      caseId,
      officerId: input.assignedOfficerId,
      actorUserId: userId,
      reason: input.reason,
    });

    await recordAuditLog(
      {
        actorUserId: userId,
        action: 'case_assigned',
        entityType: 'case',
        entityId: caseId,
        details: { assignedOfficerId: input.assignedOfficerId, reason: input.reason },
      },
      client
    );

    return updated;
  });
}
