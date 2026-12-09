-- Migration 050: files-size-bigint
-- Store file sizes above the 32-bit integer limit

ALTER TABLE files ALTER COLUMN "size" TYPE BIGINT;
