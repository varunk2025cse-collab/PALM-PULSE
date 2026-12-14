-- migrate:up
-- ==============================================================================
-- PALMPULSE Migration 003: Phase 3 Observations, Media, Screening & Expert Reviews
-- ==============================================================================

ALTER TABLE observations
    ADD COLUMN IF NOT EXISTS observation_type VARCHAR(40) NOT NULL DEFAULT 'farmer_report'
        CHECK (observation_type IN ('routine_inspection', 'farmer_report', 'field_officer_inspection', 'followup_observation')),
    ADD COLUMN IF NOT EXISTS observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE observation_media
    ADD COLUMN IF NOT EXISTS upload_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (upload_status IN ('pending', 'uploaded', 'verified', 'failed')),
    ADD COLUMN IF NOT EXISTS uploaded_by_user_id UUID REFERENCES users(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS screening_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    observation_id UUID REFERENCES observations(id) ON DELETE RESTRICT,
    case_id UUID REFERENCES cases(id) ON DELETE RESTRICT,
    priority VARCHAR(30) NOT NULL CHECK (priority IN ('routine', 'attention', 'urgent_review')),
    rule_engine_version VARCHAR(40) NOT NULL,
    contributing_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
    missing_information JSONB NOT NULL DEFAULT '[]'::jsonb,
    review_label VARCHAR(120) NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_screening_target CHECK (observation_id IS NOT NULL OR case_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_screening_observation ON screening_results(observation_id) WHERE observation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_screening_case ON screening_results(case_id) WHERE case_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS expert_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    expert_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assessment_notes TEXT NOT NULL,
    recommended_action TEXT,
    decision_reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expert_assessments_case ON expert_assessments(case_id);

-- migrate:down
DROP TABLE IF EXISTS expert_assessments;
DROP TABLE IF EXISTS screening_results;
ALTER TABLE observation_media
    DROP COLUMN IF EXISTS uploaded_by_user_id,
    DROP COLUMN IF EXISTS upload_status;
ALTER TABLE observations
    DROP COLUMN IF EXISTS observed_at,
    DROP COLUMN IF EXISTS observation_type;
