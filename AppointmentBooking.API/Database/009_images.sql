-- Phase 9: Images stored in the cloud (PostgreSQL)
-- The database keeps the delivery URL and the storage id needed to delete the file.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500) NULL,
    ADD COLUMN IF NOT EXISTS photo_public_id VARCHAR(255) NULL;

ALTER TABLE provider_profiles
    ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500) NULL,
    ADD COLUMN IF NOT EXISTS photo_public_id VARCHAR(255) NULL;

ALTER TABLE services
    ADD COLUMN IF NOT EXISTS image_url VARCHAR(500) NULL,
    ADD COLUMN IF NOT EXISTS image_public_id VARCHAR(255) NULL;
