import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import { createInspectionSchema } from './inspections.schema';
import {
  createInspectionService,
  getInspectionByIdService,
  listCaseInspectionsService,
} from './inspections.service';

const uuidSchema = z.string().uuid('Invalid ID format');

export const createInspection = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const input = createInspectionSchema.parse(req.body);
  const { inspection, created } = await createInspectionService(caseId, req.user!.id, req.user!.role, input);
  res.status(created ? 201 : 200).json({
    success: true,
    message: created ? 'Inspection recorded' : 'Inspection already synced',
    data: inspection,
  });
});

export const listCaseInspections = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const inspections = await listCaseInspectionsService(caseId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Inspections retrieved', data: inspections });
});

export const getInspectionById = asyncHandler(async (req: Request, res: Response) => {
  const inspectionId = uuidSchema.parse(req.params.inspectionId);
  const inspection = await getInspectionByIdService(inspectionId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Inspection retrieved', data: inspection });
});
