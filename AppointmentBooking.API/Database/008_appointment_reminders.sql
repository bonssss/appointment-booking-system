-- Phase 8: Appointment reminders (PostgreSQL)
-- Set once per appointment when its reminder is claimed for sending.

ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS reminder_sent_at_utc TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS ix_appointments_reminder_due
    ON appointments (start_at_utc)
    WHERE status = 'Confirmed' AND reminder_sent_at_utc IS NULL;
