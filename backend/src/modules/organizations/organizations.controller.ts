import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';

const uuidSchema = z.string().uuid('Invalid organizationId format');
import { createOrganizationSchema } from './organizations.schema';
import {
  createOrganizationService,
  getOrganizationByIdService,
  getOrganizationMembersService,
  getOrganizationsService,
} from './organizations.service';

export const createOrganization = asyncHandler(async (req: Request, res: Response) => {
  const input = createOrganizationSchema.parse(req.body);
  const org = await createOrganizationService(req.user!.id, input);
  res.status(201).json({
    success: true,
    message: 'Organization created successfully',
    data: org,
  });
});

export const getOrganizations = asyncHandler(async (req: Request, res: Response) => {
  const orgs = await getOrganizationsService(req.user!.id, req.user!.role);
  res.status(200).json({
    success: true,
    message: 'Organizations retrieved',
    data: orgs,
  });
});

export const getOrganizationById = asyncHandler(async (req: Request, res: Response) => {
  const organizationId = uuidSchema.parse(req.params.organizationId);
  const org = await getOrganizationByIdService(organizationId, req.user!.id, req.user!.role);
  res.status(200).json({
    success: true,
    message: 'Organization retrieved',
    data: org,
  });
});

export const getOrganizationMembers = asyncHandler(async (req: Request, res: Response) => {
  const organizationId = uuidSchema.parse(req.params.organizationId);
  const members = await getOrganizationMembersService(organizationId, req.user!.id, req.user!.role);
  res.status(200).json({
    success: true,
    message: 'Organization members retrieved',
    data: members,
  });
});
