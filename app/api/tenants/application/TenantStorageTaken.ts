import { ApplicationError } from '#errors';

/**
 * Two tenants on one database or index would read and write each other's data.
 *
 * CLI only. @untranslated
 */
class TenantStorageTaken extends ApplicationError<{ kind: string; value: string; owner: string }> {
  constructor(kind: 'database' | 'index', value: string, owner: string) {
    super({
      code: 'tenant.storage_taken',
      template: 'The {kind} "{value}" is already used by tenant "{owner}"',
      params: { kind, value, owner },
    });
  }
}

export { TenantStorageTaken };
