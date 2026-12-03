import { ApplicationError } from '#errors';

/**
 * The import stream names a table that is not tenant data (or not known here).
 *
 * CLI only. @untranslated
 */
export class UnknownTableInManifestError extends ApplicationError<{ table: string }> {
  constructor(table: string) {
    super({
      code: 'tenant_backup.unknown_table',
      template: "Manifest references '{table}', which is not a tenant data table.",
      params: { table },
    });
  }
}
