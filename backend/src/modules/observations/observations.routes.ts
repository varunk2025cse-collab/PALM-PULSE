import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import {
  createObservation,
  getObservationById,
  listFarmObservations,
  listObservations,
  listPalmObservations,
  updateObservation,
} from './observations.controller';

export const observationsRouter = Router();
observationsRouter.use(requireAuthenticatedUser);
observationsRouter.post('/', createObservation);
observationsRouter.get('/', listObservations);
observationsRouter.get('/:observationId', getObservationById);
observationsRouter.patch('/:observationId', updateObservation);

export const farmObservationsRouter = Router({ mergeParams: true });
farmObservationsRouter.use(requireAuthenticatedUser);
farmObservationsRouter.get('/', listFarmObservations);

export const palmObservationsRouter = Router({ mergeParams: true });
palmObservationsRouter.use(requireAuthenticatedUser);
palmObservationsRouter.get('/', listPalmObservations);
