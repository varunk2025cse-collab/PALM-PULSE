import { Router } from 'express';
import { requireRole } from '../../middleware/authorize';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import {
  createOrganization,
  getOrganizationById,
  getOrganizationMembers,
  getOrganizations,
} from './organizations.controller';

export const organizationsRouter = Router();

organizationsRouter.use(requireAuthenticatedUser);
organizationsRouter.post('/', requireRole('org_admin', 'system_admin'), createOrganization);
organizationsRouter.get('/', getOrganizations);
organizationsRouter.get('/:organizationId', getOrganizationById);
organizationsRouter.get('/:organizationId/members', getOrganizationMembers);
