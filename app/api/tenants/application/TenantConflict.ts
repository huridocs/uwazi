import { ApplicationError } from '#errors';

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
