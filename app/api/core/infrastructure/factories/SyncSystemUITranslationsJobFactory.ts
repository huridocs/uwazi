import { tenants } from '#api/tenants/index.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { SyncSystemUITranslationsJob } from '#api/core/infrastructure/jobs/SyncSystemUITranslationsJob.js';
import { ExecutionContextFactory } from './ExecutionContextFactory.js';
import { SyncSystemUITranslationsFactory } from './SyncSystemUITranslationsFactory.js';

const syncTenant = async (tenantName: string): Promise<void> => {
  await ExecutionContextFactory.runForTenant(
    tenantName,
    { telemetry: { kind: 'queue_job' } },
    async () => {
      await SyncSystemUITranslationsFactory.default().execute();
    }
  );
};

class SyncSystemUITranslationsJobFactory {
  static create(deps: Partial<ConstructorParameters<typeof SyncSystemUITranslationsJob>[0]> = {}) {
    const logger = deps.logger || ExecutionContext.logger;

    return new SyncSystemUITranslationsJob({
      tenantsManager: deps.tenantsManager || tenants,
      logger,
      syncTenant: deps.syncTenant || syncTenant,
    });
  }
}

export { SyncSystemUITranslationsJobFactory };
