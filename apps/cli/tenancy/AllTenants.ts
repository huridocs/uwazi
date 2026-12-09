import type { TenantResults } from '../contracts/TenantResults.js';
import { ErrorMapper } from '../errors/ErrorMapper.js';
import type { ErrorCategoryMappings } from '../errors/ErrorMapper.js';
import { CliTenancy } from './CliTenancy.js';
import { TenantErrors } from './TenantErrors.js';

/** Runs a query in every tenant, one after the other, without letting one failure stop it. */
class AllTenants {
  static async collect<T>(
    fn: () => Promise<T>,
    errors: ErrorCategoryMappings = TenantErrors.categories
  ): Promise<TenantResults<T>> {
    const tenants = await CliTenancy.all();

    // Chained, not Promise.all: one tenant at a time, so a sweep over every tenant never
    // holds all their connections at once.
    return tenants.reduce<Promise<TenantResults<T>>>(
      async (previous, tenant) => {
        const collected = await previous;
        try {
          collected.results.push({ tenant: tenant.name, data: await CliTenancy.run(tenant, fn) });
        } catch (error) {
          collected.errors.push({
            tenant: tenant.name,
            error: ErrorMapper.toPayload(error, { fieldMap: {}, errors }).error,
          });
        }
        return collected;
      },
      Promise.resolve({ results: [], errors: [] })
    );
  }
}

export { AllTenants };
