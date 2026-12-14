import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { getMyProfile, patchMyProfile } from './users.controller';

export const usersRouter = Router();

usersRouter.use(requireAuthenticatedUser);
usersRouter.get('/me', getMyProfile);
usersRouter.patch('/me', patchMyProfile);
