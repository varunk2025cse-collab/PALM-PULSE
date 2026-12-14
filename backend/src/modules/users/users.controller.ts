import { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { toSafeUser } from '../auth/auth.service';
import { updateUserProfile } from './users.repository';
import { updateProfileSchema } from './users.schema';

export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'User profile retrieved',
    data: req.user,
  });
});

export const patchMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const input = updateProfileSchema.parse(req.body);
  const updated = await updateUserProfile(req.user!.id, input);
  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'User not found');
  }
  res.status(200).json({
    success: true,
    message: 'User profile updated',
    data: toSafeUser(updated),
  });
});
