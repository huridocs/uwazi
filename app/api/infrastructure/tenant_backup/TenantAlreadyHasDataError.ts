import { ApplicationError } from '#errors';

/**
 * The destination tenant still holds rows; a restore must target an empty tenant (or clean first).
 *
 * CLI only. @untranslated
 */
export class TenantAlreadyHasDataError extends ApplicationError<{ tenant: string }> {
  constructor(tenant: string) {
    super({
      code: 'tenant_backup.tenant_has_data',
      template:
        "Tenant '{tenant}' already has PostgreSQL data; clean it first or import with --clear.",
      params: { tenant },
    });
  }
}
