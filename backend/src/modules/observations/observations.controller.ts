import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createObservationSchema,
  listObservationsQuerySchema,
  updateObservationSchema,
} from './observations.schema';
import {
  createObservationService,
  getObservationByIdService,
  listObservationsService,
  updateObservationService,
} from './observations.service';

const uuidSchema = z.string().uuid('Invalid ID format');

export const createObservation = asyncHandler(async (req: Request, res: Response) => {
  const input = createObservationSchema.parse(req.body);
  const { observation, created } = await createObservationService(req.user!.id, req.user!.role, input);
  res.status(created ? 201 : 200).json({
    success: true,
    message: created ? 'Observation recorded successfully' : 'Observation already synced',
    data: observation,
  });
});

export const listObservations = asyncHandler(async (req: Request, res: Response) => {
  const query = listObservationsQuerySchema.parse(req.query);
  const observations = await listObservationsService(
    req.user!.id,
    req.user!.role,
    { farmId: query.farmId, palmId: query.palmId, observationType: query.observationType },
    query.page,
    query.limit
  );
  res.status(200).json({ success: true, message: 'Observations retrieved', data: observations });
});

export const listFarmObservations = asyncHandler(async (req: Request, res: Response) => {
  const farmId = uuidSchema.parse(req.params.farmId);
  const query = listObservationsQuerySchema.parse(req.query);
  const observations = await listObservationsService(
    req.user!.id,
    req.user!.role,
    { farmId, observationType: query.observationType },
    query.page,
    query.limit
  );
  res.status(200).json({ success: true, message: 'Farm observations retrieved', data: observations });
});

export const listPalmObservations = asyncHandler(async (req: Request, res: Response) => {
  const palmId = uuidSchema.parse(req.params.palmId);
  const query = listObservationsQuerySchema.parse(req.query);
  const observations = await listObservationsService(
    req.user!.id,
    req.user!.role,
    { palmId, observationType: query.observationType },
    query.page,
    query.limit
  );
  res.status(200).json({ success: true, message: 'Palm observations retrieved', data: observations });
});

export const getObservationById = asyncHandler(async (req: Request, res: Response) => {
  const observationId = uuidSchema.parse(req.params.observationId);
  const obs = await getObservationByIdService(observationId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Observation retrieved', data: obs });
});

export const updateObservation = asyncHandler(async (req: Request, res: Response) => {
  const observationId = uuidSchema.parse(req.params.observationId);
  const updates = updateObservationSchema.parse(req.body);
  const obs = await updateObservationService(observationId, req.user!.id, req.user!.role, updates);
  res.status(200).json({ success: true, message: 'Observation updated', data: obs });
});
