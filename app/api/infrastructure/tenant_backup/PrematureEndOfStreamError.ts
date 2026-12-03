import { ApplicationError } from '#errors';

/**
 * The import stream ended before the current table's COPY section was complete.
 *
 * CLI only. @untranslated
 */
export class PrematureEndOfStreamError extends ApplicationError<{ table: string }> {
  constructor(table: string) {
    super({
      code: 'tenant_backup.premature_end',
      template: "Import stream ended before table '{table}' finished.",
      params: { table },
    });
  }
}
