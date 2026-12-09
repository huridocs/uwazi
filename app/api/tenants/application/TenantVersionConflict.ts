import { ApplicationError } from '#errors';

/** CLI only. @untranslated */
class TenantVersionConflict extends ApplicationError<{ name: string; expected: number }> {
  constructor(name: string, expected: number) {
    super({
      code: 'tenant.version_conflict',
      template: 'Tenant "{name}" changed since version {expected}: read it again and retry',
      params: { name, expected },
    });
  }
}

export { TenantVersionConflict };
