-- ==============================================================================
-- PALMPULSE PostGIS Spatial Query Tests (SRID 4326)
-- ==============================================================================

-- 1. Find farms within 15 km of Pollachi center (77.0082, 10.6589)
SELECT
    id,
    name,
    ROUND((ST_Distance(location, ST_SetSRID(ST_MakePoint(77.0082, 10.6589), 4326)::geography) / 1000.0)::numeric, 2) AS distance_km
FROM farms
WHERE ST_DWithin(location, ST_SetSRID(ST_MakePoint(77.0082, 10.6589), 4326)::geography, 15000);

-- 2. Verify farm boundary validity
SELECT id, name, ST_IsValid(boundary) AS is_valid_boundary
FROM farms
WHERE boundary IS NOT NULL;
