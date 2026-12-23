-- OAuth 2 / OpenID Connect account links (Google Sign-In)
CREATE TABLE IF NOT EXISTS oauth_accounts (
    id                SERIAL PRIMARY KEY,
    user_id           INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider          VARCHAR(40) NOT NULL,
    provider_user_id  VARCHAR(255) NOT NULL,
    created_at_utc    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_oauth_provider_user UNIQUE (provider, provider_user_id),
    CONSTRAINT uq_oauth_user_provider UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS ix_oauth_accounts_user ON oauth_accounts (user_id);
