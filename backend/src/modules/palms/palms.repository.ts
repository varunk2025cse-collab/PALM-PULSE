import { pool } from '../../database/pool';

export interface PalmRow {
  id: string;
  farm_id: string;
  palm_tag: string;
  variety: string | null;
  planted_year: number | null;
  health_status: string;
  location_geojson: unknown | null;
  created_at: Date;
  updated_at: Date;
}

export async function insertPalm(input: {
  farmId: string;
  palmTag: string;
  variety?: string;
  plantedYear?: number;
  locationGeoJson?: string;
  healthStatus: string;
}): Promise<PalmRow> {
  const res = await pool.query<PalmRow>(
    `INSERT INTO palms (farm_id, palm_tag, variety, planted_year, location, health_status)
     VALUES (
       $1, $2, $3, $4,
       CASE WHEN $5::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($5), 4326)::geography ELSE NULL END,
       $6
     )
     RETURNING id, farm_id, palm_tag, variety, planted_year, health_status,
               ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at`,
    [
      input.farmId,
      input.palmTag,
      input.variety ?? null,
      input.plantedYear ?? null,
      input.locationGeoJson ?? null,
      input.healthStatus,
    ]
  );
  return res.rows[0];
}

export async function listPalmsByFarm(farmId: string, limit: number, offset: number): Promise<PalmRow[]> {
  const res = await pool.query<PalmRow>(
    `SELECT id, farm_id, palm_tag, variety, planted_year, health_status,
            ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at
     FROM palms
     WHERE farm_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [farmId, limit, offset]
  );
  return res.rows;
}

export async function findPalmById(palmId: string): Promise<PalmRow | null> {
  const res = await pool.query<PalmRow>(
    `SELECT id, farm_id, palm_tag, variety, planted_year, health_status,
            ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at
     FROM palms WHERE id = $1 LIMIT 1`,
    [palmId]
  );
  return res.rows[0] ?? null;
}

export async function updatePalmById(
  palmId: string,
  updates: {
    palmTag?: string;
    variety?: string;
    plantedYear?: number;
    locationGeoJson?: string;
    healthStatus?: string;
  }
): Promise<PalmRow | null> {
  const res = await pool.query<PalmRow>(
    `UPDATE palms
     SET palm_tag = COALESCE($1, palm_tag),
         variety = COALESCE($2, variety),
         planted_year = COALESCE($3, planted_year),
         location = CASE WHEN $4::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($4), 4326)::geography ELSE location END,
         health_status = COALESCE($5, health_status)
     WHERE id = $6
     RETURNING id, farm_id, palm_tag, variety, planted_year, health_status,
               ST_AsGeoJSON(location)::json AS location_geojson, created_at, updated_at`,
    [
      updates.palmTag ?? null,
      updates.variety ?? null,
      updates.plantedYear ?? null,
      updates.locationGeoJson ?? null,
      updates.healthStatus ?? null,
      palmId,
    ]
  );
  return res.rows[0] ?? null;
}
