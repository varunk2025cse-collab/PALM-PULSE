import { pool } from '../../database/pool';

export interface FarmRow {
  id: string;
  owner_user_id: string;
  organization_id: string | null;
  name: string;
  village: string | null;
  district: string | null;
  area_hectares: string | null;
  location_geojson: unknown | null;
  created_at: Date;
  updated_at: Date;
}

export async function insertFarm(input: {
  ownerUserId: string;
  organizationId: string | null;
  name: string;
  village?: string;
  district: string;
  locationGeoJson?: string;
  areaHectares?: number;
}): Promise<FarmRow> {
  const res = await pool.query<FarmRow>(
    `INSERT INTO farms (owner_user_id, organization_id, name, village, district, location, area_hectares)
     VALUES (
       $1, $2, $3, $4, $5,
       CASE WHEN $6::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($6), 4326)::geography ELSE NULL END,
       $7
     )
     RETURNING id, owner_user_id, organization_id, name, village, district, area_hectares,
               ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at`,
    [
      input.ownerUserId,
      input.organizationId,
      input.name,
      input.village ?? null,
      input.district,
      input.locationGeoJson ?? null,
      input.areaHectares ?? null,
    ]
  );
  return res.rows[0];
}

export async function listAccessibleFarms(
  userId: string,
  isSystemAdmin: boolean,
  limit: number,
  offset: number
): Promise<FarmRow[]> {
  if (isSystemAdmin) {
    const res = await pool.query<FarmRow>(
      `SELECT id, owner_user_id, organization_id, name, village, district, area_hectares,
              ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at
       FROM farms ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return res.rows;
  }

  const res = await pool.query<FarmRow>(
    `SELECT f.id, f.owner_user_id, f.organization_id, f.name, f.village, f.district, f.area_hectares,
            ST_AsGeoJSON(f.location)::json AS location_geojson, f.created_at, f.updated_at
     FROM farms f
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL)
     ORDER BY f.created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  return res.rows;
}

export async function findFarmById(farmId: string): Promise<FarmRow | null> {
  const res = await pool.query<FarmRow>(
    `SELECT id, owner_user_id, organization_id, name, village, district, area_hectares,
            ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at
     FROM farms WHERE id = $1 LIMIT 1`,
    [farmId]
  );
  return res.rows[0] ?? null;
}

export async function updateFarmById(
  farmId: string,
  updates: {
    name?: string;
    village?: string;
    district?: string;
    locationGeoJson?: string;
    areaHectares?: number;
  }
): Promise<FarmRow | null> {
  const res = await pool.query<FarmRow>(
    `UPDATE farms
     SET name = COALESCE($1, name),
         village = COALESCE($2, village),
         district = COALESCE($3, district),
         location = CASE WHEN $4::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($4), 4326)::geography ELSE location END,
         area_hectares = COALESCE($5, area_hectares)
     WHERE id = $6
     RETURNING id, owner_user_id, organization_id, name, village, district, area_hectares,
               ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at`,
    [
      updates.name ?? null,
      updates.village ?? null,
      updates.district ?? null,
      updates.locationGeoJson ?? null,
      updates.areaHectares ?? null,
      farmId,
    ]
  );
  return res.rows[0] ?? null;
}
