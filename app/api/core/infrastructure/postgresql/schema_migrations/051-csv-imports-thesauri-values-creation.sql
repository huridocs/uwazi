-- Migration 051: csv-imports-thesauri-values-creation
-- Record whether a CSV import may create thesauri values

-- Existing imports were all started by admins, who may create thesauri values.
ALTER TABLE csv_imports
  ADD COLUMN IF NOT EXISTS "thesauri_values_creation" TEXT NOT NULL DEFAULT 'allowed';
