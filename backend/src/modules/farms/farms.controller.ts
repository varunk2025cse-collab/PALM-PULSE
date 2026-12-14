import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';

const uuidSchema = z.string().uuid('Invalid farmId format');
import { createFarmSchema, listFarmsQuerySchema, updateFarmSchema } from './farms.schema';
import {
  createFarmService,
  getFarmByIdService,
  listFarmsService,
  updateFarmService,
} from './farms.service';

export const createFarm = asyncHandler(async (req: Request, res: Response) => {
  const input = createFarmSchema.parse(req.body);
  const farm = await createFarmService(req.user!.id, req.user!.role, input);
  res.status(201).json({
    success: true,
    message: 'Farm created successfully',
    data: farm,
  });
});

export const listFarms = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = listFarmsQuerySchema.parse(req.query);
  const farms = await listFarmsService(req.user!.id, req.user!.role, page, limit);
  res.status(200).json({
    success: true,
    message: 'Farms retrieved',
    data: farms,
  });
});

export const getFarmById = asyncHandler(async (req: Request, res: Response) => {
  const farmId = uuidSchema.parse(req.params.farmId);
  const farm = await getFarmByIdService(farmId, req.user!.id, req.user!.role);
  res.status(200).json({
    success: true,
    message: 'Farm retrieved',
    data: farm,
  });
});

export const updateFarm = asyncHandler(async (req: Request, res: Response) => {
  const farmId = uuidSchema.parse(req.params.farmId);
  const input = updateFarmSchema.parse(req.body);
  const farm = await updateFarmService(farmId, req.user!.id, req.user!.role, input);
  res.status(200).json({
    success: true,
    message: 'Farm updated successfully',
    data: farm,
  });
});
