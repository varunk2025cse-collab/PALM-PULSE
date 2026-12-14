import { PoolClient } from 'pg';
import { pool } from '../../database/pool';

export interface OrganizationRow {
  id: string;
  name: string;
  code: string;
  region: string | null;
  is_active: boolean;
  created_at: Date;
}

export async function insertOrganization(
  client: PoolClient,
  input: { name: string; code: string; region?: string }
): Promise<OrganizationRow> {
  const res = await client.query<OrganizationRow>(
    `INSERT INTO organizations (name, code, region)
     VALUES ($1, $2, $3)
     RETURNING id, name, code, region, is_active, created_at`,
    [input.name, input.code, input.region ?? null]
  );
  return res.rows[0];
}

export async function insertOrganizationMember(
  client: PoolClient,
  input: { organizationId: string; userId: string; memberRole: string }
): Promise<void> {
  await client.query(
    `INSERT INTO organization_members (organization_id, user_id, member_role)
     VALUES ($1, $2, $3)`,
    [input.organizationId, input.userId, input.memberRole]
  );
}

export async function listUserOrganizations(userId: string, isSystemAdmin: boolean): Promise<OrganizationRow[]> {
  if (isSystemAdmin) {
    const res = await pool.query<OrganizationRow>(
      `SELECT id, name, code, region, is_active, created_at FROM organizations ORDER BY created_at DESC`
    );
    return res.rows;
  }
  const res = await pool.query<OrganizationRow>(
    `SELECT o.id, o.name, o.code, o.region, o.is_active, o.created_at
     FROM organizations o
     INNER JOIN organization_members om ON om.organization_id = o.id
     WHERE om.user_id = $1 AND om.is_active = TRUE
     ORDER BY o.created_at DESC`,
    [userId]
  );
  return res.rows;
}

export async function findOrganizationById(organizationId: string): Promise<OrganizationRow | null> {
  const res = await pool.query<OrganizationRow>(
    `SELECT id, name, code, region, is_active, created_at FROM organizations WHERE id = $1 LIMIT 1`,
    [organizationId]
  );
  return res.rows[0] ?? null;
}

export async function listOrganizationMembers(organizationId: string) {
  const res = await pool.query(
    `SELECT om.id, om.user_id, u.full_name, u.email, om.member_role, om.is_active, om.joined_at
     FROM organization_members om
     INNER JOIN users u ON u.id = om.user_id
     WHERE om.organization_id = $1
     ORDER BY om.joined_at DESC`,
    [organizationId]
  );
  return res.rows;
}
