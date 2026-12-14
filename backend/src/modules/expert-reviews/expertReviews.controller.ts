import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  getCaseReviewService,
  requestInspectionService,
  submitExpertAssessmentService,
} from './expertReviews.service';

const uuidSchema = z.string().uuid('Invalid caseId format');

const createAssessmentSchema = z.object({
  assessmentNotes: z.string().trim().min(5).max(3000),
  recommendedAction: z.string().trim().max(2000).optional(),
  decisionReason: z.string().trim().min(3).max(1000),
});

const requestInspectionSchema = z.object({
  assignedOfficerId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});

export const getCaseReview = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const data = await getCaseReviewService(caseId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Case review dossier retrieved', data });
});

export const submitExpertAssessment = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const input = createAssessmentSchema.parse(req.body);
  const data = await submitExpertAssessmentService(caseId, req.user!.id, req.user!.role, input);
  res.status(201).json({ success: true, message: 'Expert assessment recorded', data });
});

export const requestInspection = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const input = requestInspectionSchema.parse(req.body);
  const data = await requestInspectionService(caseId, req.user!.id, req.user!.role, input);
  res.status(200).json({ success: true, message: 'Inspection requested and case assigned', data });
});
