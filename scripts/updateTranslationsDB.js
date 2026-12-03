import { randomUUID } from 'crypto';
import { DB } from '#api/odm/index.js';
import { tenants } from '#api/tenants/index.js';
import { config } from '#api/config.js';
import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import { JobsDispatcherFactory } from '#api/core/infrastructure/factories/JobsDispatcherFactory.js';
import { ExecutionContextFactory } from '#api/core/infrastructure/factories/ExecutionContextFactory.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { SyncJobsDispatcher } from '#api/core/libs/queue/infrastructure/SyncJobsDispatcher.js';
import { withFeature } from '#api/core/libs/logger/infrastructure/StandardLogger.js';
import { StandardJSONWriter } from '#api/core/libs/logger/infrastructure/writers/StandardJSONWriter.js';
import { SyncSystemUITranslationsJob } from '#api/core/infrastructure/jobs/SyncSystemUITranslationsJob.js';
import { SyncSystemUITranslationsJobFactory } from '#api/core/infrastructure/factories/SyncSystemUITranslationsJobFactory.js';

const isAsync = process.argv.includes('--async');

process.on('unhandledRejection', error => {
  throw error;
});

const createDispatcher = async () => {
  if (isAsync) {
    return JobsDispatcherFactory.system();
  }

  const registry = {};
  const dispatcher = new SyncJobsDispatcher(registry);
  registry.SyncSystemUITranslationsJob = async () => SyncSystemUITranslationsJobFactory.create({});
  return dispatcher;
};

const run = async () => {
  await DB.connect(config.DBHOST, config.DBAUTH);
  await tenants.setupTenants();

  const dispatcher = await createDispatcher();
  const correlationId = randomUUID();
  const logger = LoggerFactory.systemLogger(
    withFeature(StandardJSONWriter, 'translation-sync'),
    correlationId
  );

  await ExecutionContextFactory.run(
    {
      correlationId,
      telemetry: { kind: 'cli' },
      overrides: {
        jobsDispatcher: () => dispatcher,
        logger: () => logger,
      },
    },
    async () => {
      await dispatcher.dispatch(SyncSystemUITranslationsJob, { correlationId });
    }
  );

  await DB.disconnect();
  await PostgresDB.disconnect();

  process.stdout.write(
    isAsync
      ? `Dispatched System UI translations sync (correlation ${correlationId})\n`
      : 'System UI translations sync complete\n'
  );
};

await run().catch(async error => {
  await DB.disconnect().catch(() => {});
  await PostgresDB.disconnect().catch(() => {});
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
