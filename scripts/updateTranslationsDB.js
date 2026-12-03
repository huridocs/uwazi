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
import { MigrationHumanReadableWriter } from '#api/core/libs/logger/infrastructure/writers/MigrationHumanReadableWriter.js';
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

const disconnect = async () => {
  await DB.disconnect();
  await PostgresDB.disconnect();
};

const isAlreadyQueued = async (dispatcher, logger) => {
  const existingJobs = await dispatcher.countByName(SyncSystemUITranslationsJob);
  if (existingJobs === 0) {
    return false;
  }

  logger.warning(
    `Skipping System UI translations sync dispatch: ${existingJobs} SyncSystemUITranslationsJob(s) already queued`
  );
  return true;
};

const dispatchSync = async (dispatcher, correlationId, logger) => {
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
};

const finalMessage = (skipped, correlationId) => {
  if (skipped) {
    return 'System UI translations sync already queued\n';
  }
  if (isAsync) {
    return `Dispatched System UI translations sync (correlation ${correlationId})\n`;
  }
  return 'System UI translations sync complete\n';
};

const createLogger = correlationId =>
  isAsync
    ? LoggerFactory.systemLogger(withFeature(StandardJSONWriter, 'translation-sync'), correlationId)
    : LoggerFactory.systemLogger(MigrationHumanReadableWriter, correlationId);

const run = async () => {
  await DB.connect(config.DBHOST, config.DBAUTH);
  await tenants.setupTenants();

  const dispatcher = await createDispatcher();
  const correlationId = randomUUID();
  const logger = createLogger(correlationId);

  const skipped = isAsync && (await isAlreadyQueued(dispatcher, logger));

  if (!skipped) {
    await dispatchSync(dispatcher, correlationId, logger);
  }

  await disconnect();
  process.stdout.write(finalMessage(skipped, correlationId));
};

await run().catch(async error => {
  await DB.disconnect().catch(() => {});
  await PostgresDB.disconnect().catch(() => {});
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
