# Phase 5 GIS Audit — PALMPULSE

## 1. Existing GIS Schema (`001_initial_schema.sql`)
- **PostGIS:** Enabled (`3.6 USE_GEOS=1 USE_PROJ=1 USE_STATS=1`), `SRID 4326` (WGS 84) everywhere.
- **Tables & Spatial Columns:**
  - `farms`: `boundary geometry(MultiPolygon, 4326)` (`ST_IsValid` check) + `location geography(Point, 4326)` with GiST indexes (`idx_farms_boundary_gist`, `idx_farms_location_gist`).
  - `palms`: `location geography(Point, 4326)` with GiST index (`idx_palms_location_gist`).
  - `observations`: `location geography(Point, 4326)` with GiST index (`idx_observations_location_gist`).
  - `cases`: No duplicate location column; derives location from `COALESCE(p.location, f.location)` (palm location if known, else farm location).
- **Migration Decision:** Existing spatial columns and GiST indexes are sufficient. **No new database migration is required.**

## 2. Security & Privacy Requirements
- Every geospatial query must enforce `owner_user_id = $1 OR (organization_id IS NOT NULL AND active organization_members)`.
- Never expose farmer `email`, `phone`, `full_name`, or private S3 keys in GeoJSON properties.
- Geographic concentration is operational prioritization only—never an outbreak confirmation.
