import { SyncSystemUITranslationsJob } from '#api/core/infrastructure/jobs/SyncSystemUITranslationsJob.js';
import { createMockLogger } from '#api/core/libs/logger/infrastructure/MockLogger.js';
import { Tenants } from '#api/tenants/tenantContext.js';

const tenantsManager = {
  tenants: {
    default: { name: 'default' },
    cluster: { name: 'cluster' },
  },
} as unknown as Tenants;

describe('SyncSystemUITranslationsJob', () => {
  it('should sync every tenant and heartbeat after each', async () => {
    const syncTenant = jest.fn().mockResolvedValue(undefined);
    const heartbeat = jest.fn();
    const logger = createMockLogger();

    const job = new SyncSystemUITranslationsJob({ tenantsManager, logger, syncTenant });

    await job.handleDispatch(heartbeat, {}, { retryCount: 0, maxRetries: 3, namespace: 'system' });

    expect(syncTenant).toHaveBeenCalledTimes(2);
    expect(syncTenant.mock.calls.map(([name]) => name)).toEqual(['default', 'cluster']);
    expect(heartbeat).toHaveBeenCalledTimes(2);
  });

  it('should log the start and completion of the sync', async () => {
    const syncTenant = jest.fn().mockResolvedValue(undefined);
    const heartbeat = jest.fn();
    const logger = createMockLogger();

    const job = new SyncSystemUITranslationsJob({ tenantsManager, logger, syncTenant });

    await job.handleDispatch(heartbeat, {}, { retryCount: 0, maxRetries: 3, namespace: 'system' });

    const infoMessages = (logger.info as jest.Mock).mock.calls.map(
      ([message]: [string]) => message
    );
    expect(infoMessages).toEqual(expect.arrayContaining(['Starting System UI translations sync']));
    expect(infoMessages).toEqual(expect.arrayContaining(['System UI translations sync complete']));
  });
});
