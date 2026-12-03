import { Tenants } from '#api/tenants/tenantContext.js';
import {
  Dispatchable,
  HeartbeatCallback,
  JobInfo,
  Params,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { Logger } from '#api/core/libs/logger/contracts/Logger.js';
import { QueueOptions } from '#api/core/libs/queue/application/QueueOptions.js';
import { PrivilegedJob } from './PrivilegedJob.js';

type SyncSystemUITranslationsJobDeps = {
  tenantsManager: Tenants;
  logger: Logger;
  /** Runs the sync inside the given tenant's execution context. */
  syncTenant: (tenantName: string) => Promise<void>;
};

@QueueOptions({ lockWindow: 1000 * 60 * 30, maxRetries: 3, retryDelay: 1000 * 60 * 5 })
@PrivilegedJob()
class SyncSystemUITranslationsJob implements Dispatchable {
  constructor(private deps: SyncSystemUITranslationsJobDeps) {}

  async handleDispatch(
    heartbeat: HeartbeatCallback,
    _params: Params,
    _jobInfo?: JobInfo
  ): Promise<void> {
    const tenantNames = Object.keys(this.deps.tenantsManager.tenants);
    this.deps.logger.info('Starting System UI translations sync', { tenants: tenantNames });

    for (const tenantName of tenantNames) {
      // eslint-disable-next-line no-await-in-loop -- tenants must run sequentially
      await this.deps.syncTenant(tenantName);
      // eslint-disable-next-line no-await-in-loop -- heartbeat must wait for the tenant to finish
      await heartbeat();
    }

    this.deps.logger.info('System UI translations sync complete');
  }
}

export { SyncSystemUITranslationsJob };
export type { SyncSystemUITranslationsJobDeps };
