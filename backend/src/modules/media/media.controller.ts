import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import { confirmUploadSchema, requestUploadUrlSchema } from './media.schema';
import {
  confirmMediaUploadService,
  listObservationMediaService,
  requestMediaUploadService,
} from './media.service';

const uuidSchema = z.string().uuid('Invalid observationId format');

export const requestUploadUrl = asyncHandler(async (req: Request, res: Response) => {
  const observationId = uuidSchema.parse(req.params.observationId);
  const input = requestUploadUrlSchema.parse(req.body);
  const result = await requestMediaUploadService(observationId, req.user!.id, req.user!.role, input);
  res.status(201).json({ success: true, message: 'Upload URL generated', data: result });
});

export const confirmUpload = asyncHandler(async (req: Request, res: Response) => {
  const observationId = uuidSchema.parse(req.params.observationId);
  const { mediaId } = confirmUploadSchema.parse(req.body);
  const media = await confirmMediaUploadService(observationId, mediaId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Media upload verified', data: media });
});

export const listMedia = asyncHandler(async (req: Request, res: Response) => {
  const observationId = uuidSchema.parse(req.params.observationId);
  const media = await listObservationMediaService(observationId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Observation media retrieved', data: media });
});
