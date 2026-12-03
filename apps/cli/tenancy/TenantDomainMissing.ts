import { ApplicationError } from '#errors';

class TenantDomainMissing extends ApplicationError<{ tenant: string }> {
  constructor(tenant: string) {
    super({
      code: 'tenant.domain_missing',
      template: 'Tenant "{tenant}" has no domain configured',
      params: { tenant },
    });
  }
}

export { TenantDomainMissing };
