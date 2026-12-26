-- Phase 11: Booking rules and admin activity log (PostgreSQL)
-- Defaults keep the previous behaviour until a provider changes them.

ALTER TABLE provider_profiles
    ADD COLUMN IF NOT EXISTS buffer_minutes INT NOT NULL DEFAULT 0
        CONSTRAINT ck_provider_profiles_buffer CHECK (buffer_minutes BETWEEN 0 AND 240),
    ADD COLUMN IF NOT EXISTS cancellation_notice_hours INT NOT NULL DEFAULT 0
        CONSTRAINT ck_provider_profiles_notice CHECK (cancellation_notice_hours BETWEEN 0 AND 168);

-- Copied from the provider when booking, so a later policy change never affects existing bookings.
ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS cancellation_notice_hours_snapshot INT NOT NULL DEFAULT 0;

-- Names are copied so entries stay readable after an account or category is renamed or removed.
CREATE TABLE IF NOT EXISTS admin_audit_log (
    id              SERIAL PRIMARY KEY,
    admin_user_id   INT NULL REFERENCES users(id) ON DELETE SET NULL,
    admin_name      VARCHAR(150) NOT NULL,
    action          VARCHAR(60) NOT NULL,
    target_type     VARCHAR(40) NOT NULL,
    target_id       INT NOT NULL,
    target_name     VARCHAR(400) NOT NULL,
    details         VARCHAR(1000) NULL,
    created_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_admin_audit_log_created ON admin_audit_log (created_at_utc DESC, id DESC);
