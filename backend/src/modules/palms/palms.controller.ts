import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';

const uuidSchema = z.string().uuid('Invalid ID format');
import { createPalmSchema, listPalmsQuerySchema, updatePalmSchema } from './palms.schema';
import { createPalmService, getPalmByIdService, listPalmsService, updatePalmService } from './palms.service';

export const createPalm = asyncHandler(async (req: Request, res: Response) => {
  const farmId = uuidSchema.parse(req.params.farmId);
  const input = createPalmSchema.parse(req.body);
  const palm = await createPalmService(farmId, req.user!.id, req.user!.role, input);
  res.status(201).json({
    success: true,
    message: 'Palm registered successfully',
    data: palm,
  });
});

export const listPalms = asyncHandler(async (req: Request, res: Response) => {
  const farmId = uuidSchema.parse(req.params.farmId);
  const { page, limit } = listPalmsQuerySchema.parse(req.query);
  const palms = await listPalmsService(farmId, req.user!.id, req.user!.role, page, limit);
  res.status(200).json({
    success: true,
    message: 'Palms retrieved',
    data: palms,
  });
});

export const getPalmById = asyncHandler(async (req: Request, res: Response) => {
  const palmId = uuidSchema.parse(req.params.palmId);
  const palm = await getPalmByIdService(palmId, req.user!.id, req.user!.role);
  res.status(200).json({
    success: true,
    message: 'Palm retrieved',
    data: palm,
  });
});

export const updatePalm = asyncHandler(async (req: Request, res: Response) => {
  const palmId = uuidSchema.parse(req.params.palmId);
  const input = updatePalmSchema.parse(req.body);
  const palm = await updatePalmService(palmId, req.user!.id, req.user!.role, input);
  res.status(200).json({
    success: true,
    message: 'Palm updated successfully',
    data: palm,
  });
});
