import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { createInspection, getInspectionById, listCaseInspections } from './inspections.controller';

export const caseInspectionsRouter = Router({ mergeParams: true });
caseInspectionsRouter.use(requireAuthenticatedUser);
caseInspectionsRouter.post('/', createInspection);
caseInspectionsRouter.get('/', listCaseInspections);

export const inspectionsRouter = Router();
inspectionsRouter.use(requireAuthenticatedUser);
inspectionsRouter.get('/:inspectionId', getInspectionById);
