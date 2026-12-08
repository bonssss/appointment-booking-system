-- Phase 3: Providers, Services & Schedules Schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS provider_profiles (
    id              SERIAL PRIMARY KEY,
    user_id         INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    display_name    VARCHAR(150) NOT NULL,
    description     TEXT NULL,
    phone_number    VARCHAR(30) NULL,
    address         VARCHAR(300) NULL,
    time_zone_id    VARCHAR(100) NOT NULL DEFAULT 'UTC',
    is_approved     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_provider_profiles_user_id ON provider_profiles (user_id);

CREATE TABLE IF NOT EXISTS service_categories (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(120) NOT NULL UNIQUE,
    description     TEXT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS services (
    id                  SERIAL PRIMARY KEY,
    provider_profile_id INT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
    service_category_id INT NOT NULL REFERENCES service_categories(id),
    name                VARCHAR(150) NOT NULL,
    description         TEXT NULL,
    duration_minutes    INT NOT NULL CHECK (duration_minutes > 0),
    price               NUMERIC(10, 2) NULL CHECK (price IS NULL OR price >= 0),
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_services_provider_id ON services (provider_profile_id);
CREATE INDEX IF NOT EXISTS ix_services_category_id ON services (service_category_id);

CREATE TABLE IF NOT EXISTS weekly_availability (
    id                  SERIAL PRIMARY KEY,
    provider_profile_id INT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
    day_of_week         INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_local_time    TIME NOT NULL,
    end_local_time      TIME NOT NULL CHECK (end_local_time > start_local_time),
    effective_from      DATE NULL,
    effective_to        DATE NULL
);

CREATE INDEX IF NOT EXISTS ix_weekly_availability_provider_day
    ON weekly_availability (provider_profile_id, day_of_week);

CREATE TABLE IF NOT EXISTS blocked_times (
    id                  SERIAL PRIMARY KEY,
    provider_profile_id INT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
    start_at_utc        TIMESTAMPTZ NOT NULL,
    end_at_utc          TIMESTAMPTZ NOT NULL CHECK (end_at_utc > start_at_utc),
    reason              VARCHAR(250) NULL,
    created_at_utc      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_blocked_times_provider_range
    ON blocked_times (provider_profile_id, start_at_utc, end_at_utc);
