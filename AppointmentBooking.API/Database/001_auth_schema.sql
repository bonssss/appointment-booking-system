-- Phase 2: Authentication & Account Security Schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    phone_number    VARCHAR(30) NULL,
    password        TEXT NOT NULL,
    role            VARCHAR(50) NOT NULL DEFAULT 'Customer',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Existing installations need the column too (CREATE TABLE IF NOT EXISTS is a no-op).
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number VARCHAR(30) NULL;

CREATE INDEX IF NOT EXISTS ix_users_email ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id                   SERIAL PRIMARY KEY,
    user_id              INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash           VARCHAR(128) NOT NULL UNIQUE,
    expires_at_utc       TIMESTAMPTZ NOT NULL,
    created_at_utc       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at_utc       TIMESTAMPTZ NULL,
    replaced_by_token_id INT NULL REFERENCES refresh_tokens(id)
);

CREATE INDEX IF NOT EXISTS ix_refresh_tokens_user_id ON refresh_tokens (user_id);
