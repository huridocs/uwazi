-- Migration 047: add-tenants-version
-- Add a per-row version to the tenants registry for optimistic concurrency.
--
-- Every write increments it; a caller that sends the version it read has its write refused when
-- the row changed since. Nullable with no default, like the Mongo field: a row never written since
-- this migration has none and counts as version 0. It is not in the tenants_version trigger: it
-- only changes together with the fields that trigger already watches.

ALTER TABLE tenants ADD COLUMN IF NOT EXISTS "version" INTEGER;
