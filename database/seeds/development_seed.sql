-- ==============================================================================
-- PALMPULSE Development Seed Data
-- Representative data for Pollachi-Coimbatore region (SRID 4326)
-- ==============================================================================

BEGIN;

-- 1. Users (passwords are placeholder hashes, never real credentials)
INSERT INTO users (id, full_name, email, phone, password_hash, role, preferred_language) VALUES
    ('11111111-1111-1111-1111-111111111111', 'Karthik Raja', 'karthik.farmer@example.com', '+919842200001', '$2b$12$placeholderhashfarmer000000000000000000000000000000', 'farmer', 'ta'),
    ('22222222-2222-2222-2222-222222222222', 'Meena Sundaram', 'meena.officer@example.com', '+919842200002', '$2b$12$placeholderhashofficer00000000000000000000000000000', 'field_officer', 'ta'),
    ('33333333-3333-3333-3333-333333333333', 'Dr. Aravind Kumar', 'aravind.expert@example.com', '+919842200003', '$2b$12$placeholderhashexpert000000000000000000000000000000', 'expert', 'en');

-- 2. Organization
INSERT INTO organizations (id, name, code, region) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Pollachi Coconut Growers FPO', 'PCGFPO-01', 'Pollachi-Coimbatore');

-- 3. Organization Members
INSERT INTO organization_members (organization_id, user_id, member_role) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'field_officer'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'expert');

-- 4. Farms (1 org-managed, 1 independent with NULL organization_id)
INSERT INTO farms (id, owner_user_id, organization_id, name, village, district, boundary, location, area_hectares) VALUES
    (
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        '11111111-1111-1111-1111-111111111111',
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'Anaimalai East Grove',
        'Anaimalai',
        'Coimbatore',
        ST_GeomFromText('MULTIPOLYGON(((76.9300 10.5800, 76.9350 10.5800, 76.9350 10.5850, 76.9300 10.5850, 76.9300 10.5800)))', 4326),
        ST_SetSRID(ST_MakePoint(76.9325, 10.5825), 4326)::geography,
        2.50
    ),
    (
        'cccccccc-cccc-cccc-cccc-cccccccccccc',
        '11111111-1111-1111-1111-111111111111',
        NULL,
        'Independent Thondamuthur Plot',
        'Thondamuthur',
        'Coimbatore',
        NULL,
        ST_SetSRID(ST_MakePoint(76.8500, 10.9900), 4326)::geography,
        1.20
    );

-- 5. Palms
INSERT INTO palms (id, farm_id, palm_tag, variety, planted_year, location, health_status) VALUES
    ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'PALM-001', 'West Coast Tall', 2015, ST_SetSRID(ST_MakePoint(76.9326, 10.5826), 4326)::geography, 'suspected');

-- 6. Case (starts as suspected)
INSERT INTO cases (id, farm_id, palm_id, organization_id, opened_by_user_id, assigned_officer_id, status, priority, suspected_condition) VALUES
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'suspected', 'high', 'Root wilt suspected');

-- 7. Observation
INSERT INTO observations (id, farm_id, palm_id, case_id, reported_by_user_id, symptoms, notes, location, idempotency_key, client_created_at) VALUES
    ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '11111111-1111-1111-1111-111111111111', '{"yellowing": true, "flaccidity": true}'::jsonb, 'Lower fronds yellowing', ST_SetSRID(ST_MakePoint(76.9326, 10.5826), 4326)::geography, 'seed-obs-001', NOW());

COMMIT;
