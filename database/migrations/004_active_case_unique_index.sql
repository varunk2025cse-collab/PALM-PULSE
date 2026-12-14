-- migrate:up
-- ==============================================================================
-- PALMPULSE Migration 004: Partial Unique Index for Active Palm Cases
-- Prevents concurrent duplicate active cases for the same (farm_id, palm_id).
-- Farm-level cases (palm_id IS NULL) may have multiple active cases.
-- ==============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_cases_active_palm
    ON cases(farm_id, palm_id)
    WHERE palm_id IS NOT NULL AND status IN ('suspected', 'under_review');

-- migrate:down
DROP INDEX IF EXISTS uq_cases_active_palm;
