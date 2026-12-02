import { ApplicationError } from '#errors';

/**
 * The export stream was produced by a different Postgres schema than this database has.
 *
 * CLI only. @untranslated
 */
export class SchemaVersionMismatchError extends ApplicationError<{
  exported: number;
  current: number;
}> {
  constructor(exported: number, current: number) {
    super({
      code: 'tenant_backup.schema_version_mismatch',
      template:
        'Schema version mismatch: the export stream is from schema version {exported}, but this database is at {current}. Run migrations to match the export before importing.',
      params: { exported, current },
    });
  }
}
