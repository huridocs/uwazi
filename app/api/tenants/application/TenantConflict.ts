import { ApplicationError } from '#errors';

/** CLI only. @untranslated */
class TenantConflict extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({
      code: 'tenant.conflict',
      template: 'Tenant "{name}" already exists in the active registry',
      params: { name },
    });
  }
}

export { TenantConflict };
