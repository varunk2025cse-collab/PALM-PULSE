-- migrate:up
-- ==============================================================================
-- PALMPULSE Migration 002: Persistent JWT Revocation Store
-- ==============================================================================

CREATE TABLE revoked_tokens (
    jti UUID PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_revoked_tokens_expires_at ON revoked_tokens(expires_at);

-- migrate:down
DROP TABLE IF EXISTS revoked_tokens;
