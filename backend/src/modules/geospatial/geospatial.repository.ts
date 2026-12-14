import { pool } from '../../database/pool';

export interface BBoxFilter {
  west?: number;
  south?: number;
  east?: number;
  north?: number;
  status?: string;
  priority?: string;
  from?: string;
  to?: string;
  organizationId?: string;
  farmId?: string;
  limit: number;
}

export async function queryAuthorizedFarmsGeo(userId: string, isSystemAdmin: boolean, filter: BBoxFilter) {
  const hasBbox = filter.west !== undefined;
  const res = await pool.query(
    `SELECT f.id, f.name, f.village, f.district, f.organization_id,
            ST_AsGeoJSON(COALESCE(f.boundary, f.location::geometry))::json AS geometry
     FROM farms f
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND (f.boundary IS NOT NULL OR f.location IS NOT NULL)
       AND ($3::boolean = FALSE OR ST_Intersects(
             COALESCE(f.boundary, f.location::geometry),
             ST_MakeEnvelope($4, $5, $6, $7, 4326)
           ))
       AND ($8::uuid IS NULL OR f.organization_id = $8)
     ORDER BY f.created_at DESC
     LIMIT $9`,
    [
      userId,
      isSystemAdmin,
      hasBbox,
      filter.west ?? 0,
      filter.south ?? 0,
      filter.east ?? 0,
      filter.north ?? 0,
      filter.organizationId ?? null,
      filter.limit,
    ]
  );
  return res.rows;
}

export async function queryAuthorizedPalmsGeo(userId: string, isSystemAdmin: boolean, filter: BBoxFilter) {
  const hasBbox = filter.west !== undefined;
  const res = await pool.query(
    `SELECT p.id, p.farm_id, p.palm_tag, p.health_status,
            ST_AsGeoJSON(p.location)::json AS geometry
     FROM palms p
     INNER JOIN farms f ON f.id = p.farm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND p.location IS NOT NULL
       AND ($3::boolean = FALSE OR ST_Intersects(p.location::geometry, ST_MakeEnvelope($4, $5, $6, $7, 4326)))
       AND ($8::uuid IS NULL OR p.farm_id = $8)
     ORDER BY p.created_at DESC
     LIMIT $9`,
    [
      userId,
      isSystemAdmin,
      hasBbox,
      filter.west ?? 0,
      filter.south ?? 0,
      filter.east ?? 0,
      filter.north ?? 0,
      filter.farmId ?? null,
      filter.limit,
    ]
  );
  return res.rows;
}

export async function queryAuthorizedCasesGeo(userId: string, isSystemAdmin: boolean, filter: BBoxFilter) {
  const hasBbox = filter.west !== undefined;
  const res = await pool.query(
    `SELECT c.id, c.farm_id, c.palm_id, c.organization_id, c.status, c.priority,
            c.suspected_condition, c.created_at,
            ST_AsGeoJSON(COALESCE(p.location, f.location))::json AS geometry
     FROM cases c
     INNER JOIN farms f ON f.id = c.farm_id
     LEFT JOIN palms p ON p.id = c.palm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND COALESCE(p.location, f.location) IS NOT NULL
       AND ($3::boolean = FALSE OR ST_Intersects(
             COALESCE(p.location, f.location)::geometry,
             ST_MakeEnvelope($4, $5, $6, $7, 4326)
           ))
       AND ($8::text IS NULL OR c.status = $8)
       AND ($9::text IS NULL OR c.priority = $9)
       AND ($10::timestamptz IS NULL OR c.created_at >= $10)
       AND ($11::timestamptz IS NULL OR c.created_at <= $11)
       AND ($12::uuid IS NULL OR c.organization_id = $12)
       AND ($13::uuid IS NULL OR c.farm_id = $13)
     ORDER BY c.created_at DESC
     LIMIT $14`,
    [
      userId,
      isSystemAdmin,
      hasBbox,
      filter.west ?? 0,
      filter.south ?? 0,
      filter.east ?? 0,
      filter.north ?? 0,
      filter.status ?? null,
      filter.priority ?? null,
      filter.from ?? null,
      filter.to ?? null,
      filter.organizationId ?? null,
      filter.farmId ?? null,
      filter.limit,
    ]
  );
  return res.rows;
}

export async function queryNearbyCases(
  userId: string,
  isSystemAdmin: boolean,
  lat: number,
  lon: number,
  radiusKm: number,
  limit: number
) {
  const res = await pool.query(
    `SELECT c.id, c.farm_id, c.palm_id, c.status, c.priority, c.suspected_condition, c.created_at,
            ROUND((ST_Distance(COALESCE(p.location, f.location), ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography) / 1000.0)::numeric, 2) AS distance_km,
            ST_AsGeoJSON(COALESCE(p.location, f.location))::json AS geometry
     FROM cases c
     INNER JOIN farms f ON f.id = c.farm_id
     LEFT JOIN palms p ON p.id = c.palm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND COALESCE(p.location, f.location) IS NOT NULL
       AND ST_DWithin(
             COALESCE(p.location, f.location),
             ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography,
             $5 * 1000.0
           )
     ORDER BY distance_km ASC
     LIMIT $6`,
    [userId, isSystemAdmin, lon, lat, radiusKm, limit]
  );
  return res.rows;
}

export async function queryGeographicSummary(userId: string, isSystemAdmin: boolean, filter: BBoxFilter) {
  const res = await pool.query(
    `SELECT
       COUNT(*)::int AS total_cases,
       COUNT(*) FILTER (WHERE c.status = 'suspected')::int AS suspected_count,
       COUNT(*) FILTER (WHERE c.status = 'under_review')::int AS under_review_count,
       COUNT(*) FILTER (WHERE c.status = 'confirmed')::int AS confirmed_count,
       COUNT(*) FILTER (WHERE c.status = 'ruled_out')::int AS ruled_out_count,
       COUNT(*) FILTER (WHERE c.status = 'closed')::int AS closed_count,
       COUNT(DISTINCT c.farm_id)::int AS farms_represented,
       COUNT(DISTINCT c.palm_id)::int AS palms_represented
     FROM cases c
     INNER JOIN farms f ON f.id = c.farm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND ($3::uuid IS NULL OR c.organization_id = $3)`,
    [userId, isSystemAdmin, filter.organizationId ?? null]
  );
  return res.rows[0];
}

export async function queryGridConcentrations(
  userId: string,
  isSystemAdmin: boolean,
  filter: BBoxFilter,
  gridDegrees = 0.02,
  minCount = 2
) {
  const res = await pool.query(
    `SELECT
       ST_AsGeoJSON(ST_Centroid(ST_Collect(COALESCE(p.location, f.location)::geometry)))::json AS center,
       COUNT(*)::int AS total_cases,
       COUNT(*) FILTER (WHERE c.status = 'suspected')::int AS suspected_count,
       COUNT(*) FILTER (WHERE c.status = 'under_review')::int AS under_review_count,
       COUNT(*) FILTER (WHERE c.status = 'confirmed')::int AS confirmed_count,
       COUNT(*) FILTER (WHERE c.status = 'ruled_out')::int AS ruled_out_count,
       COUNT(*) FILTER (WHERE c.status = 'closed')::int AS closed_count,
       COUNT(DISTINCT c.farm_id)::int AS farms_represented,
       COUNT(DISTINCT c.palm_id)::int AS palms_represented,
       MIN(c.created_at) AS earliest_case_at,
       MAX(c.created_at) AS latest_case_at
     FROM cases c
     INNER JOIN farms f ON f.id = c.farm_id
     LEFT JOIN palms p ON p.id = c.palm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND COALESCE(p.location, f.location) IS NOT NULL
       AND ($3::uuid IS NULL OR c.organization_id = $3)
       AND ($4::timestamptz IS NULL OR c.created_at >= $4)
       AND ($5::timestamptz IS NULL OR c.created_at <= $5)
     GROUP BY ST_SnapToGrid(COALESCE(p.location, f.location)::geometry, $6)
     HAVING COUNT(*) >= $7
     ORDER BY total_cases DESC
     LIMIT $8`,
    [
      userId,
      isSystemAdmin,
      filter.organizationId ?? null,
      filter.from ?? null,
      filter.to ?? null,
      gridDegrees,
      minCount,
      filter.limit,
    ]
  );
  return res.rows;
}
