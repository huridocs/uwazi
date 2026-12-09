import { ApplicationError } from '#errors';

/**
 * The current tenant's data is not in Postgres, so it cannot be exported, imported or cleaned.
 *
 * CLI only. @untranslated
 */
export class NotPostgresTenantError extends ApplicationError<{ tenant: string }> {
  constructor(tenant: string) {
    super({
      code: 'tenant_backup.not_postgres',
      template:
        "Tenant '{tenant}' is not running on Postgres, so its PostgreSQL data cannot be exported, imported or cleaned.",
      params: { tenant },
    });
  }
}
