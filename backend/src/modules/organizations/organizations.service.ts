import { withTransaction } from '../../database/transaction';
import { verifyOrganizationMembership } from '../../middleware/authorize';
import { ApiError } from '../../utils/ApiError';
import { recordAuditLog } from '../../utils/audit';
import { UserRole } from '../auth/auth.types';
import {
  findOrganizationById,
  insertOrganization,
  insertOrganizationMember,
  listOrganizationMembers,
  listUserOrganizations,
} from './organizations.repository';

export async function createOrganizationService(
  actorUserId: string,
  input: { name: string; code: string; region?: string }
) {
  return withTransaction(async (client) => {
    const org = await insertOrganization(client, input);
    await insertOrganizationMember(client, {
      organizationId: org.id,
      userId: actorUserId,
      memberRole: 'org_admin',
    });
    await recordAuditLog(
      {
        actorUserId,
        action: 'organization_created',
        entityType: 'organization',
        entityId: org.id,
        details: { code: org.code },
      },
      client
    );
    return org;
  });
}

export async function getOrganizationsService(userId: string, role: UserRole) {
  return listUserOrganizations(userId, role === 'system_admin');
}

export async function getOrganizationByIdService(organizationId: string, userId: string, role: UserRole) {
  if (role !== 'system_admin') {
    await verifyOrganizationMembership(organizationId, userId);
  }
  const org = await findOrganizationById(organizationId);
  if (!org) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found');
  }
  return org;
}

export async function getOrganizationMembersService(organizationId: string, userId: string, role: UserRole) {
  if (role !== 'system_admin') {
    await verifyOrganizationMembership(organizationId, userId);
  }
  return listOrganizationMembers(organizationId);
}
