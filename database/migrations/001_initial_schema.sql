-- migrate:up
-- ==============================================================================
-- PALMPULSE Initial Schema Migration (15 Core Tables)
-- Managed by dbmate | PostgreSQL + PostGIS (SRID 4326)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- ------------------------------------------------------------------------------
-- Shared Trigger Functions
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only; UPDATE and DELETE are prohibited';
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 1. users
-- ------------------------------------------------------------------------------
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(30) UNIQUE,
    password_hash TEXT NOT NULL,
    role VARCHAR(40) NOT NULL CHECK (role IN ('farmer', 'field_officer', 'expert', 'org_admin', 'system_admin')),
    preferred_language VARCHAR(5) NOT NULL DEFAULT 'ta' CHECK (preferred_language IN ('en', 'ta')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_contact_required CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. organizations
-- ------------------------------------------------------------------------------
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    region VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_organizations_updated_at
    BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. organization_members
-- ------------------------------------------------------------------------------
CREATE TABLE organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    member_role VARCHAR(40) NOT NULL CHECK (member_role IN ('farmer', 'field_officer', 'expert', 'org_admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_org_member UNIQUE (organization_id, user_id)
);

CREATE INDEX idx_org_members_user ON organization_members(user_id);
CREATE TRIGGER trg_org_members_updated_at
    BEFORE UPDATE ON organization_members FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. farms
-- ------------------------------------------------------------------------------
CREATE TABLE farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    village VARCHAR(150),
    district VARCHAR(150) DEFAULT 'Coimbatore',
    boundary geometry(MultiPolygon, 4326),
    location geography(Point, 4326),
    area_hectares NUMERIC(10, 4) CHECK (area_hectares IS NULL OR area_hectares > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_farms_boundary_valid CHECK (boundary IS NULL OR ST_IsValid(boundary))
);

CREATE INDEX idx_farms_owner ON farms(owner_user_id);
CREATE INDEX idx_farms_org ON farms(organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_farms_boundary_gist ON farms USING GIST(boundary);
CREATE INDEX idx_farms_location_gist ON farms USING GIST(location);

CREATE TRIGGER trg_farms_updated_at
    BEFORE UPDATE ON farms FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. palms
-- ------------------------------------------------------------------------------
CREATE TABLE palms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    palm_tag VARCHAR(80) NOT NULL,
    variety VARCHAR(100),
    planted_year INTEGER CHECK (planted_year IS NULL OR (planted_year >= 1900 AND planted_year <= 2100)),
    location geography(Point, 4326),
    health_status VARCHAR(40) NOT NULL DEFAULT 'healthy' CHECK (health_status IN ('healthy', 'suspected', 'affected', 'removed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_palms_id_farm UNIQUE (id, farm_id),
    CONSTRAINT uq_palms_farm_tag UNIQUE (farm_id, palm_tag)
);

CREATE INDEX idx_palms_farm ON palms(farm_id);
CREATE INDEX idx_palms_location_gist ON palms USING GIST(location);

CREATE TRIGGER trg_palms_updated_at
    BEFORE UPDATE ON palms FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 6. cases
-- ------------------------------------------------------------------------------
CREATE TABLE cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE RESTRICT,
    palm_id UUID,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    opened_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assigned_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'suspected' CHECK (status IN ('suspected', 'under_review', 'confirmed', 'closed', 'ruled_out')),
    priority VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    suspected_condition VARCHAR(150),
    confirmed_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    confirmed_at TIMESTAMPTZ,
    confirmation_notes TEXT,
    status_changed_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    status_change_reason TEXT,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cases_id_farm UNIQUE (id, farm_id),
    CONSTRAINT fk_cases_palm_farm FOREIGN KEY (palm_id, farm_id) REFERENCES palms(id, farm_id) ON DELETE RESTRICT,
    CONSTRAINT chk_cases_confirmation_complete CHECK (
        status <> 'confirmed' OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL)
    )
);

CREATE INDEX idx_cases_farm_status ON cases(farm_id, status);
CREATE INDEX idx_cases_org_status ON cases(organization_id, status) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_cases_assigned_officer ON cases(assigned_officer_id) WHERE assigned_officer_id IS NOT NULL;

CREATE OR REPLACE FUNCTION validate_case_org_consistency()
RETURNS TRIGGER AS $$
DECLARE
    v_farm_org_id UUID;
BEGIN
    SELECT organization_id INTO v_farm_org_id FROM farms WHERE id = NEW.farm_id;
    IF v_farm_org_id IS DISTINCT FROM NEW.organization_id THEN
        RAISE EXCEPTION 'Case organization_id (%) must strictly match farm organization_id (%)', NEW.organization_id, v_farm_org_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION prevent_farm_org_mismatch()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.organization_id IS DISTINCT FROM NEW.organization_id THEN
        IF EXISTS (SELECT 1 FROM cases WHERE farm_id = NEW.id) THEN
            RAISE EXCEPTION 'Cannot change farm organization_id while cases exist for farm %', NEW.id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_farms_org_consistency
    BEFORE UPDATE ON farms FOR EACH ROW EXECUTE FUNCTION prevent_farm_org_mismatch();

CREATE OR REPLACE FUNCTION validate_case_lifecycle()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'suspected' THEN
            RAISE EXCEPTION 'New cases must start with status suspected, got %', NEW.status;
        END IF;
        RETURN NEW;
    END IF;

    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    IF NEW.status_changed_by IS NULL THEN
        RAISE EXCEPTION 'status_changed_by is required for case status transitions';
    END IF;

    IF NEW.status_change_reason IS NULL OR length(btrim(NEW.status_change_reason)) = 0 THEN
        RAISE EXCEPTION 'Non-empty status_change_reason is required for case status transitions';
    END IF;

    IF OLD.status = 'suspected' AND NEW.status IN ('under_review', 'ruled_out') THEN
        RETURN NEW;
    ELSIF OLD.status = 'under_review' AND NEW.status IN ('confirmed', 'ruled_out', 'closed') THEN
        RETURN NEW;
    ELSIF OLD.status = 'confirmed' AND NEW.status = 'closed' THEN
        RETURN NEW;
    ELSIF OLD.status = 'ruled_out' AND NEW.status = 'closed' THEN
        RETURN NEW;
    ELSE
        RAISE EXCEPTION 'Invalid case status transition from % to %', OLD.status, NEW.status;
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION record_case_status_transition()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details)
        VALUES (
            NEW.status_changed_by,
            'case_status_transition',
            'case',
            NEW.id,
            jsonb_build_object(
                'old_status', OLD.status,
                'new_status', NEW.status,
                'reason', NEW.status_change_reason,
                'transitioned_at', NOW()
            )
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cases_org_consistency
    BEFORE INSERT OR UPDATE ON cases FOR EACH ROW EXECUTE FUNCTION validate_case_org_consistency();

CREATE TRIGGER trg_cases_lifecycle
    BEFORE INSERT OR UPDATE ON cases FOR EACH ROW EXECUTE FUNCTION validate_case_lifecycle();

CREATE TRIGGER trg_cases_status_audit
    AFTER UPDATE ON cases FOR EACH ROW EXECUTE FUNCTION record_case_status_transition();

CREATE TRIGGER trg_cases_updated_at
    BEFORE UPDATE ON cases FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 7. observations
-- ------------------------------------------------------------------------------
CREATE TABLE observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE RESTRICT,
    palm_id UUID,
    case_id UUID,
    reported_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    symptoms JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes TEXT,
    location geography(Point, 4326),
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    client_created_at TIMESTAMPTZ NOT NULL,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_observations_palm_farm FOREIGN KEY (palm_id, farm_id) REFERENCES palms(id, farm_id) ON DELETE RESTRICT,
    CONSTRAINT fk_observations_case_farm FOREIGN KEY (case_id, farm_id) REFERENCES cases(id, farm_id) ON DELETE RESTRICT
);

CREATE INDEX idx_observations_farm ON observations(farm_id);
CREATE INDEX idx_observations_case ON observations(case_id) WHERE case_id IS NOT NULL;
CREATE INDEX idx_observations_location_gist ON observations USING GIST(location);

CREATE TRIGGER trg_observations_updated_at
    BEFORE UPDATE ON observations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 8. observation_media
-- ------------------------------------------------------------------------------
CREATE TABLE observation_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    observation_id UUID NOT NULL REFERENCES observations(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('image', 'audio')),
    s3_key TEXT NOT NULL UNIQUE,
    mime_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    client_created_at TIMESTAMPTZ NOT NULL,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_obs_media_observation ON observation_media(observation_id);

-- ------------------------------------------------------------------------------
-- 9. inspections
-- ------------------------------------------------------------------------------
CREATE TABLE inspections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    inspector_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
    findings TEXT,
    location geography(Point, 4326),
    inspected_at TIMESTAMPTZ NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    client_created_at TIMESTAMPTZ NOT NULL,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inspections_case ON inspections(case_id);
CREATE INDEX idx_inspections_inspector ON inspections(inspector_user_id);

CREATE TRIGGER trg_inspections_updated_at
    BEFORE UPDATE ON inspections FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 10. diagnostic_samples
-- ------------------------------------------------------------------------------
CREATE TABLE diagnostic_samples (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    collected_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    sample_code VARCHAR(80) NOT NULL UNIQUE,
    sample_type VARCHAR(80) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'collected' CHECK (status IN ('collected', 'in_transit', 'received', 'tested', 'rejected')),
    collected_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_diag_samples_case ON diagnostic_samples(case_id);

CREATE TRIGGER trg_diag_samples_updated_at
    BEFORE UPDATE ON diagnostic_samples FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 11. diagnostic_results
-- ------------------------------------------------------------------------------
CREATE TABLE diagnostic_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sample_id UUID NOT NULL REFERENCES diagnostic_samples(id) ON DELETE RESTRICT,
    test_method VARCHAR(150) NOT NULL,
    laboratory_name VARCHAR(200),
    result_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (result_status IN ('pending', 'preliminary', 'final', 'amended', 'cancelled')),
    result_reference VARCHAR(120),
    lab_result JSONB NOT NULL DEFAULT '{}'::jsonb,
    expert_interpretation TEXT,
    verified_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    verified_at TIMESTAMPTZ,
    tested_at TIMESTAMPTZ,
    reported_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_diag_results_verification CHECK (
        (verified_by IS NULL AND verified_at IS NULL) OR
        (verified_by IS NOT NULL AND verified_at IS NOT NULL)
    )
);

CREATE INDEX idx_diag_results_sample ON diagnostic_results(sample_id);

CREATE TRIGGER trg_diag_results_updated_at
    BEFORE UPDATE ON diagnostic_results FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 12. management_plans
-- ------------------------------------------------------------------------------
CREATE TABLE management_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'superseded')),
    approved_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    instructions JSONB NOT NULL DEFAULT '{}'::jsonb,
    summary TEXT NOT NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_mgmt_plans_id_case UNIQUE (id, case_id),
    CONSTRAINT uq_mgmt_plans_case_version UNIQUE (case_id, version_number),
    CONSTRAINT chk_mgmt_plan_approval CHECK (
        status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)
    ),
    CONSTRAINT chk_mgmt_plan_approval_pair CHECK (
        (approved_by IS NULL AND approved_at IS NULL) OR
        (approved_by IS NOT NULL AND approved_at IS NOT NULL)
    )
);

CREATE INDEX idx_mgmt_plans_case ON management_plans(case_id);

CREATE TRIGGER trg_mgmt_plans_updated_at
    BEFORE UPDATE ON management_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 13. followups
-- ------------------------------------------------------------------------------
CREATE TABLE followups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    management_plan_id UUID NOT NULL,
    recorded_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'skipped')),
    notes TEXT,
    followup_date DATE NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    client_created_at TIMESTAMPTZ NOT NULL,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_followups_plan_case FOREIGN KEY (management_plan_id, case_id) REFERENCES management_plans(id, case_id) ON DELETE RESTRICT
);

CREATE INDEX idx_followups_case ON followups(case_id);
CREATE INDEX idx_followups_plan ON followups(management_plan_id);

CREATE TRIGGER trg_followups_updated_at
    BEFORE UPDATE ON followups FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------------------------
-- 14. notifications
-- ------------------------------------------------------------------------------
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    language VARCHAR(5) NOT NULL DEFAULT 'ta' CHECK (language IN ('en', 'ta')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, created_at DESC) WHERE is_read = FALSE;

-- ------------------------------------------------------------------------------
-- 15. audit_logs (Append-Only)
-- ------------------------------------------------------------------------------
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id UUID NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_user_id) WHERE actor_user_id IS NOT NULL;
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

CREATE TRIGGER trg_audit_logs_immutable
    BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();


-- migrate:down
-- ==============================================================================
-- Rollback: Drops all 15 tables, triggers, and helper functions.
-- WARNING: Destructive operation — drops all schema data.
-- ==============================================================================
DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS followups;
DROP TABLE IF EXISTS management_plans;
DROP TABLE IF EXISTS diagnostic_results;
DROP TABLE IF EXISTS diagnostic_samples;
DROP TABLE IF EXISTS inspections;
DROP TABLE IF EXISTS observation_media;
DROP TABLE IF EXISTS observations;
DROP TRIGGER IF EXISTS trg_cases_status_audit ON cases;
DROP TRIGGER IF EXISTS trg_cases_lifecycle ON cases;
DROP TRIGGER IF EXISTS trg_cases_org_consistency ON cases;
DROP TABLE IF EXISTS cases;
DROP TABLE IF EXISTS palms;
DROP TRIGGER IF EXISTS trg_farms_org_consistency ON farms;
DROP TABLE IF EXISTS farms;
DROP TABLE IF EXISTS organization_members;
DROP TABLE IF EXISTS organizations;
DROP TABLE IF EXISTS users;

DROP FUNCTION IF EXISTS record_case_status_transition();
DROP FUNCTION IF EXISTS prevent_farm_org_mismatch();
DROP FUNCTION IF EXISTS validate_case_lifecycle();
DROP FUNCTION IF EXISTS validate_case_org_consistency();
DROP FUNCTION IF EXISTS prevent_audit_log_mutation();
DROP FUNCTION IF EXISTS set_updated_at();
