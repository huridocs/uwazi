-- Migration 048: add-settings-version
-- Add a version to the settings singleton for optimistic concurrency.
--
-- Every write increments it; a caller that sends the version it read has its write refused when
-- the row changed since. Nullable with no default, like the Mongo field: a row never written since
-- this migration has none and counts as version 0.

ALTER TABLE settings ADD COLUMN IF NOT EXISTS "version" INTEGER;
