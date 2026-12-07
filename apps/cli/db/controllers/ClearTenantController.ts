import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import { PgTenantBackup } from '#api/infrastructure/tenant_backup/PgTenantBackup.js';
import type { ClearTenantOutput } from '../contracts.js';
import type { TenantBackupDeps } from './TenantBackupDeps.js';
import { reindexTenant } from './reindexTenant.js';

type ClearTenantInput = { reindex?: boolean };

function resolveDeps(deps: TenantBackupDeps) {
  return {
    pool: deps.pool ?? PostgresDB.adminPool(),
    reindex: deps.reindex ?? reindexTenant,
  };
}

/**
 * Deletes every PostgreSQL row of the current tenant (registry row untouched), then reindexes the
 * now-empty tenant so Elasticsearch drops the stale documents. `reindex: false` skips the reindex.
 */
class ClearTenantController {
  static async handle(
    input: ClearTenantInput = {},
    deps: TenantBackupDeps = {}
  ): Promise<ClearTenantOutput> {
    const { pool, reindex } = resolveDeps(deps);
    const tenantId = ExecutionContext.currentTenant.name;

    const result = await new PgTenantBackup(pool).clean(tenantId);
    if (input.reindex !== false) {
      await reindex(tenantId);
    }

    return result;
  }
}

export { ClearTenantController };
export type { ClearTenantInput };
