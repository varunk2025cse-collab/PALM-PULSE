import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createCaseSchema,
  linkObservationSchema,
  listCasesQuerySchema,
  updateCaseStatusSchema,
} from './cases.schema';
import {
  createCaseService,
  getCaseByIdService,
  linkObservationToCaseService,
  listCasesService,
  updateCaseStatusService,
} from './cases.service';

const uuidSchema = z.string().uuid('Invalid caseId format');

export const createCase = asyncHandler(async (req: Request, res: Response) => {
  const input = createCaseSchema.parse(req.body);
  const created = await createCaseService(req.user!.id, req.user!.role, input);
  res.status(201).json({ success: true, message: 'Case created successfully', data: created });
});

export const listCases = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, status } = listCasesQuerySchema.parse(req.query);
  const cases = await listCasesService(req.user!.id, req.user!.role, status, page, limit);
  res.status(200).json({ success: true, message: 'Cases retrieved', data: cases });
});

export const getCaseById = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const found = await getCaseByIdService(caseId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Case retrieved', data: found });
});

export const updateCaseStatus = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const input = updateCaseStatusSchema.parse(req.body);
  const updated = await updateCaseStatusService(caseId, req.user!.id, req.user!.role, input);
  res.status(200).json({ success: true, message: 'Case status updated', data: updated });
});

export const linkObservation = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const { observationId } = linkObservationSchema.parse(req.body);
  const linked = await linkObservationToCaseService(caseId, observationId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Observation linked to case', data: linked });
});
