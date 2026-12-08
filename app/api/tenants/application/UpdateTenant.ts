import type { UseCase } from '#api/core/libs/UseCase.js';
import type { TenantsDataSource, TenantRecord } from './contracts/TenantsDataSource.js';
import { TenantNotFound } from './errors.js';
import type { UpdateTenantInput } from './tenantInputs.js';
import type { TenantStorageClaims } from './TenantStorageClaims.js';

/**
 * Changes an existing tenant. Omitted fields are left alone, fields sent as null are removed. A
 * `version` sent is the one the caller read: the write is refused if the tenant changed since.
 */
class UpdateTenant implements UseCase<UpdateTenantInput, TenantRecord> {
  constructor(
    private readonly tenants: TenantsDataSource,
    private readonly claims: TenantStorageClaims
  ) {}

  async execute({ name, version, ...patch }: UpdateTenantInput): Promise<TenantRecord> {
    if (!(await this.tenants.getByName(name))) {
      throw new TenantNotFound(name);
    }

    await this.claims.ensureFree(name, patch);

    return this.tenants.upsert(name, patch, { expectedVersion: version });
  }
}

export { UpdateTenant };
