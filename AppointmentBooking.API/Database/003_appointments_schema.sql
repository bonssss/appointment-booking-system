-- Phase 4: Appointment Booking Engine Schema (PostgreSQL)

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS appointments (
    id                          SERIAL PRIMARY KEY,
    public_reference            VARCHAR(32) NOT NULL UNIQUE,
    customer_user_id            INT NOT NULL REFERENCES users(id),
    provider_profile_id         INT NOT NULL REFERENCES provider_profiles(id),
    service_id                  INT NOT NULL REFERENCES services(id),
    service_name_snapshot       VARCHAR(150) NOT NULL,
    duration_minutes_snapshot   INT NOT NULL CHECK (duration_minutes_snapshot > 0),
    price_snapshot              NUMERIC(10, 2) NULL,
    start_at_utc                TIMESTAMPTZ NOT NULL,
    end_at_utc                  TIMESTAMPTZ NOT NULL CHECK (end_at_utc > start_at_utc),
    status                      VARCHAR(40) NOT NULL
        CONSTRAINT ck_appointments_status CHECK (status IN (
            'Pending', 'Confirmed', 'Rejected',
            'CancelledByCustomer', 'CancelledByProvider', 'CancelledByAdmin',
            'Completed', 'NoShow', 'Rescheduled'
        )),
    customer_note               TEXT NULL,
    created_at_utc              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ex_appointments_no_overlap
        EXCLUDE USING gist (
            provider_profile_id WITH =,
            tstzrange(start_at_utc, end_at_utc, '[)') WITH &&
        )
        WHERE (status IN ('Pending', 'Confirmed'))
);

CREATE INDEX IF NOT EXISTS ix_appointments_customer ON appointments (customer_user_id, start_at_utc DESC);
-- Existing installations created before this constraint need it added explicitly.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_appointments_status') THEN
        ALTER TABLE appointments
            ADD CONSTRAINT ck_appointments_status CHECK (status IN (
                'Pending', 'Confirmed', 'Rejected',
                'CancelledByCustomer', 'CancelledByProvider', 'CancelledByAdmin',
                'Completed', 'NoShow', 'Rescheduled'
            ));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_appointments_provider ON appointments (provider_profile_id, start_at_utc);

CREATE TABLE IF NOT EXISTS appointment_status_history (
    id                  SERIAL PRIMARY KEY,
    appointment_id      INT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    old_status          VARCHAR(40) NULL,
    new_status          VARCHAR(40) NOT NULL,
    changed_by_user_id  INT NOT NULL REFERENCES users(id),
    changed_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reason              TEXT NULL
);

CREATE INDEX IF NOT EXISTS ix_appointment_status_history_appointment_id
    ON appointment_status_history (appointment_id, changed_at_utc);
