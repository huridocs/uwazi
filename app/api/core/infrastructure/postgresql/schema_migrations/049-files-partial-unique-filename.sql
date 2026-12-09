-- Migration 049: files-partial-unique-filename
-- Allow URL attachments to share a filename while keeping stored files unique

DROP INDEX IF EXISTS files_filename_unique;

CREATE UNIQUE INDEX IF NOT EXISTS files_filename_unique
  ON files ("tenant_id", "filename")
  WHERE "url" IS NULL;
