import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { createCase, getCaseById, linkObservation, listCases, updateCaseStatus } from './cases.controller';

export const casesRouter = Router();
casesRouter.use(requireAuthenticatedUser);
casesRouter.post('/', createCase);
casesRouter.get('/', listCases);
casesRouter.get('/:caseId', getCaseById);
casesRouter.patch('/:caseId/status', updateCaseStatus);
casesRouter.post('/:caseId/observations', linkObservation);
