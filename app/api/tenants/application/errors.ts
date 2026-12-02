import { ApplicationError } from '#errors';

/** CLI only. @untranslated */
class TenantNotFound extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({ code: 'tenant.not_found', template: 'Tenant "{name}" not found', params: { name } });
  }
}

export { TenantNotFound };
