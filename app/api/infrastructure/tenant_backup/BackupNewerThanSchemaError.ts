import { ApplicationError } from '#errors';

/**
 * The backup was exported from a newer schema than this code's migrations reach: no downgrades.
 *
 * CLI only. @untranslated
 */
export class BackupNewerThanSchemaError extends ApplicationError<{
  backup: number;
  latest: number;
}> {
  constructor(backup: number, latest: number) {
    super({
      code: 'tenant_backup.backup_newer_than_schema',
      template:
        'The backup is at schema version {backup}, newer than the latest migration ({latest}). Migrations only go forward: upgrade it with a release that has those migrations.',
      params: { backup, latest },
    });
  }
}
