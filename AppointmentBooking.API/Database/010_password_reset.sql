-- Phase 10: Password reset links (PostgreSQL)
-- Only a hash of each link's token is stored, so a leaked table cannot be used to reset passwords.

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id              SERIAL PRIMARY KEY,
    user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(128) NOT NULL UNIQUE,
    expires_at_utc  TIMESTAMPTZ NOT NULL,
    used_at_utc     TIMESTAMPTZ NULL,
    created_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_password_reset_tokens_user_created
    ON password_reset_tokens (user_id, created_at_utc DESC);
