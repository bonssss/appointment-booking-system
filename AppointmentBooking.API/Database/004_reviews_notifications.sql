-- Phase 5: Reviews & Notifications Schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS reviews (
    id                  SERIAL PRIMARY KEY,
    appointment_id      INT NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    customer_user_id    INT NOT NULL REFERENCES users(id),
    provider_profile_id INT NOT NULL REFERENCES provider_profiles(id),
    rating              INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment             TEXT NULL,
    is_visible          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_reviews_provider_visible
    ON reviews (provider_profile_id, created_at_utc DESC)
    WHERE is_visible = TRUE;

CREATE TABLE IF NOT EXISTS notifications (
    id                  SERIAL PRIMARY KEY,
    user_id             INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type                VARCHAR(50) NOT NULL,
    title               VARCHAR(200) NOT NULL,
    message             TEXT NOT NULL,
    related_entity_id   INT NULL,
    is_read             BOOLEAN NOT NULL DEFAULT FALSE,
    created_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at_utc         TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS ix_notifications_user_unread
    ON notifications (user_id, is_read, created_at_utc DESC);
