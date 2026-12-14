import { PoolClient } from 'pg';
import { pool } from '../../database/pool';

export interface ObservationRow {
  id: string;
  farm_id: string;
  palm_id: string | null;
  case_id: string | null;
  reported_by_user_id: string;
  observation_type: string;
  symptoms: unknown;
  notes: string | null;
  location_geojson: unknown | null;
  observed_at: Date;
  idempotency_key: string;
  client_created_at: Date;
  synced_at: Date;
  created_at: Date;
  updated_at: Date;
}

export async function findObservationByIdempotencyKey(
  idempotencyKey: string,
  client?: PoolClient
): Promise<ObservationRow | null> {
  const exec = client ?? pool;
  const res = await exec.query<ObservationRow>(
    `SELECT id, farm_id, palm_id, case_id, reported_by_user_id, observation_type, symptoms, notes,
            ST_AsGeoJSON(location)::json AS location_geojson, observed_at, idempotency_key,
            client_created_at, synced_at, created_at, updated_at
     FROM observations WHERE idempotency_key = $1 LIMIT 1`,
    [idempotencyKey]
  );
  return res.rows[0] ?? null;
}

export async function insertObservation(
  client: PoolClient,
  input: {
    farmId: string;
    palmId: string | null;
    reportedByUserId: string;
    observationType: string;
    symptoms: string[];
    notes?: string;
    locationGeoJson?: string;
    observedAt: string;
    idempotencyKey: string;
    clientCreatedAt: string;
  }
): Promise<{ row: ObservationRow; created: boolean }> {
  const res = await client.query<ObservationRow>(
    `INSERT INTO observations (
       farm_id, palm_id, reported_by_user_id, observation_type, symptoms, notes,
       location, observed_at, idempotency_key, client_created_at
     )
     VALUES (
       $1, $2, $3, $4, $5::jsonb, $6,
       CASE WHEN $7::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($7), 4326)::geography ELSE NULL END,
       $8, $9, $10
     )
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id, farm_id, palm_id, case_id, reported_by_user_id, observation_type, symptoms, notes,
               ST_AsGeoJSON(location)::json AS location_geojson, observed_at, idempotency_key,
               client_created_at, synced_at, created_at, updated_at`,
    [
      input.farmId,
      input.palmId,
      input.reportedByUserId,
      input.observationType,
      JSON.stringify(input.symptoms),
      input.notes ?? null,
      input.locationGeoJson ?? null,
      input.observedAt,
      input.idempotencyKey,
      input.clientCreatedAt,
    ]
  );

  if (res.rows[0]) {
    return { row: res.rows[0], created: true };
  }
  const existing = await findObservationByIdempotencyKey(input.idempotencyKey, client);
  return { row: existing!, created: false };
}

export async function findObservationById(observationId: string): Promise<ObservationRow | null> {
  const res = await pool.query<ObservationRow>(
    `SELECT id, farm_id, palm_id, case_id, reported_by_user_id, observation_type, symptoms, notes,
            ST_AsGeoJSON(location)::json AS location_geojson, observed_at, idempotency_key,
            client_created_at, synced_at, created_at, updated_at
     FROM observations WHERE id = $1 LIMIT 1`,
    [observationId]
  );
  return res.rows[0] ?? null;
}

export async function listAccessibleObservations(
  userId: string,
  isSystemAdmin: boolean,
  filters: { farmId?: string; palmId?: string; observationType?: string },
  limit: number,
  offset: number
): Promise<ObservationRow[]> {
  const res = await pool.query<ObservationRow>(
    `SELECT o.id, o.farm_id, o.palm_id, o.case_id, o.reported_by_user_id, o.observation_type, o.symptoms, o.notes,
            ST_AsGeoJSON(o.location)::json AS location_geojson, o.observed_at, o.idempotency_key,
            o.client_created_at, o.synced_at, o.created_at, o.updated_at
     FROM observations o
     INNER JOIN farms f ON f.id = o.farm_id
     LEFT JOIN organization_members om
       ON om.organization_id = f.organization_id AND om.user_id = $1 AND om.is_active = TRUE
     WHERE ($2::boolean = TRUE OR f.owner_user_id = $1 OR (f.organization_id IS NOT NULL AND om.id IS NOT NULL))
       AND ($3::uuid IS NULL OR o.farm_id = $3)
       AND ($4::uuid IS NULL OR o.palm_id = $4)
       AND ($5::text IS NULL OR o.observation_type = $5)
     ORDER BY o.observed_at DESC
     LIMIT $6 OFFSET $7`,
    [
      userId,
      isSystemAdmin,
      filters.farmId ?? null,
      filters.palmId ?? null,
      filters.observationType ?? null,
      limit,
      offset,
    ]
  );
  return res.rows;
}

export async function updateObservationById(
  observationId: string,
  updates: { symptoms?: string[]; notes?: string }
): Promise<ObservationRow | null> {
  const res = await pool.query<ObservationRow>(
    `UPDATE observations
     SET symptoms = COALESCE($1::jsonb, symptoms),
         notes = COALESCE($2, notes)
     WHERE id = $3
     RETURNING id, farm_id, palm_id, case_id, reported_by_user_id, observation_type, symptoms, notes,
               ST_AsGeoJSON(location)::json AS location_geojson, observed_at, idempotency_key,
               client_created_at, synced_at, created_at, updated_at`,
    [updates.symptoms ? JSON.stringify(updates.symptoms) : null, updates.notes ?? null, observationId]
  );
  return res.rows[0] ?? null;
}
