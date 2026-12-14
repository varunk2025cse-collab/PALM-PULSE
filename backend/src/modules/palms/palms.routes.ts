import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { createPalm, getPalmById, listPalms, updatePalm } from './palms.controller';

export const farmPalmsRouter = Router({ mergeParams: true });
farmPalmsRouter.use(requireAuthenticatedUser);
farmPalmsRouter.post('/', createPalm);
farmPalmsRouter.get('/', listPalms);

export const palmsRouter = Router();
palmsRouter.use(requireAuthenticatedUser);
palmsRouter.get('/:palmId', getPalmById);
palmsRouter.patch('/:palmId', updatePalm);
