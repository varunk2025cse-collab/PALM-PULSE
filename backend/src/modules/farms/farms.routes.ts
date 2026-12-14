import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { createFarm, getFarmById, listFarms, updateFarm } from './farms.controller';

export const farmsRouter = Router();

farmsRouter.use(requireAuthenticatedUser);
farmsRouter.post('/', createFarm);
farmsRouter.get('/', listFarms);
farmsRouter.get('/:farmId', getFarmById);
farmsRouter.patch('/:farmId', updateFarm);
