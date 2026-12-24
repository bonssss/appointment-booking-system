-- Marks Google-created accounts that still need to choose Customer/Provider
ALTER TABLE users ADD COLUMN IF NOT EXISTS oauth_role_pending BOOLEAN NOT NULL DEFAULT FALSE;
