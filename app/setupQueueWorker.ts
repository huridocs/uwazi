/* eslint-disable max-statements */
import { getCurrentScope, captureException, close } from '@sentry/node-core/light';
import { inspect } from 'util';
import { config } from '#api/config.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { applicationEventsBus } from '#api/core/libs/eventsbus/index.js';
import { LogEntry } from '#api/core/libs/logger/infrastructure/LogEntry.js';
import { LogWriter } from '#api/core/libs/logger/infrastructure/LogWriter.js';
import { withFeature } from '#api/core/libs/logger/infrastructure/StandardLogger.js';
import { StandardJSONWriter } from '#api/core/libs/logger/infrastructure/writers/StandardJSONWriter.js';
import { Dispatchable } from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { DispatchableClass } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import {
  PostgresRoundRobinQueueAdapter,
  RoundRobinQueueAdapter,
} from '#api/core/libs/queue/configuration/factories.js';
import {
  QueueWorker,
  QueueWorkerErrorHandler,
} from '#api/core/libs/queue/infrastructure/QueueWorker.js';
import { registerEventListeners } from '#api/eventListeners.js';
import { Redis } from '#api/infrastructure/Redis.js';
import { DB } from '#api/odm/index.js';
import { setupWorkerSockets } from '#api/socketio/setupSockets.js';
import { tenants } from '#api/tenants/index.js';
import { prettifyError } from '#api/utils/handleError.js';
import { initSentry } from './initSentry.js';
import { registerJobs } from './queueRegistry.js';
import { ListenerRegistration } from '#api/ListenerRegistration.js';
import { JobsDispatcherFactory } from '#api/core/infrastructure/factories/JobsDispatcherFactory.js';
import { ExecutionContext, ExecutionContextDeps } from '#api/core/libs/ExecutionContext.js';
import { Job, QueueAdapter } from '#api/core/libs/queue/infrastructure/QueueAdapter.js';
import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import { CleanupExpiredPasswordRecoveriesJobScheduler } from '#api/core/infrastructure/jobs/cleanupExpiredPasswordRecoveriesJob/CleanupExpiredPasswordRecoveriesJobScheduler.js';
import { ActivityLogComposition } from '#activitylog/composition';
import { CleanupExpiredCaptchasJobScheduler } from '#api/core/infrastructure/jobs/cleanupExpiredCaptchasJob/CleanupExpiredCaptchasJobScheduler.js';
import { isPrivilegedJob } from '#api/core/infrastructure/jobs/PrivilegedJob.js';
import { User } from '#api/users.v2/model/User.js';
import { UsersDirectoryFactory } from '#api/core/infrastructure/factories/UsersDirectoryFactory.js';
import { ExecutionContextFactory } from '#api/core/infrastructure/factories/ExecutionContextFactory.js';

type Props = {
  standAloneProcess?: boolean;
};

const jobLogWriter =
  (writer: LogWriter): LogWriter =>
  (log: LogEntry) => {
    const { params, ...job } = log.metadata?.job ?? {};
    writer(
      new LogEntry(
        log.message,
        log.timestamp,
        log.level,
        log.tenant,
        log.correlationId ?? params?.correlationId,
        {
          ...log.metadata,
          ...(log.metadata?.job ? { job } : {}),
          ...(job?.namespace ? { tenant: job.namespace } : {}),
        }
      )
    );
  };

const logger = LoggerFactory.systemLogger(
  jobLogWriter(withFeature(StandardJSONWriter, 'Queue worker'))
);

function register<T extends Dispatchable>(
  this: QueueWorker,
  dispatchable: DispatchableClass<T>,
  factory: (namespace: string, job: Job) => Promise<T>
) {
  this.register(dispatchable, async (namespace, job) => {
    let deps!: ExecutionContextDeps;
    let instance!: T;
    const tenantName = namespace === 'system' ? config.defaultTenant.name : namespace;

    const isSystem = isPrivilegedJob(dispatchable);

    await tenants.run(async () => {
      const { userId, correlationId, sessionId } = job.params as any;

      deps = ExecutionContextFactory.build({
        tenant: tenants.current(),
        correlationId,
        sessionId,
        telemetry: { kind: 'queue_job' },
        overrides: { jobsDispatcher: () => JobsDispatcherFactory.forNamespace(namespace) },
      });

      if (isSystem) {
        deps.actor = User.system();
      } else if (userId) {
        // getActor for `groups`: they drive permission checks inside the job, and
        // User.createFrom defaults a missing `groups` to [], losing access silently.
        // getDataOrThrow so an unresolvable user fails the job instead of becoming
        // User.createFrom(null)'s anonymous, permissionless actor.
        const user = (await UsersDirectoryFactory.default().getActor(userId)).getDataOrThrow();

        deps.actor = User.createFrom(user);
      } else {
        throw new Error(
          'Missing userId: UwaziJobHandler jobs must use UwaziDispatcherFactory. ' +
            'Plain jobs must use @PrivilegedJob().'
        );
      }

      instance = await ExecutionContext.run(deps, async () => factory(namespace, job));
    }, tenantName);

    // v1 backwards compatibility only (probably)
    ExecutionContext.attachContext(instance, 'handleDispatch', deps);

    return instance;
  });
}

const queueAdapterFor = (backend: typeof config.queueBackend): QueueAdapter =>
  backend === 'postgres' ? PostgresRoundRobinQueueAdapter() : RoundRobinQueueAdapter();

const captureError: QueueWorkerErrorHandler = (error, context) => {
  const prettyError: { logLevel: 'debug' | 'warning' | 'error'; message: string } =
    prettifyError(error);
  logger[prettyError.logLevel](inspect(error), { job: context?.job });
  if (prettyError.logLevel === 'error') {
    const scope = getCurrentScope();
    if (context?.job) {
      scope.setExtra('job', context.job);
    }
    captureException(error);
  }
};

function setupQueueWorker(props?: Props) {
  const standAloneProcess = props?.standAloneProcess ?? false;

  if (standAloneProcess) {
    initSentry();
  }

  logger.info('Starting worker');
  DB.connect(config.DBHOST, config.DBAUTH)
    .then(async () => {
      const redisClient = await Redis.connect();
      logger.info('Connected to Redis');
      if (standAloneProcess) {
        setupWorkerSockets(redisClient);
      }
      logger.info('Connected to MongoDB');
      const adapter = queueAdapterFor(config.queueBackend);
      logger.info('Polling the job queue', { queueBackend: config.queueBackend });
      if (config.defaultTenant.featureFlags?.postgresCore && config.queueBackend === 'mongo') {
        logger.warning(
          'FEATURE_FLAG_POSTGRES_CORE is on but QUEUE_BACKEND is mongo; postgresCore tenant jobs are written to Postgres and this worker will not process them. Set QUEUE_BACKEND=postgres.'
        );
      }
      const queueWorker = new QueueWorker(config.queueName, adapter, logger, captureError);

      await tenants.setupTenants();
      logger.info('Set tenants up');

      registerJobs(register.bind(queueWorker));
      ListenerRegistration.registerEvents();
      logger.info('Registered jobs', { jobs: queueWorker.getRegisteredJobs() });

      // 'system' jobs live on the store selected by SYSTEM_JOBS_BACKEND. Schedule them from the
      // worker that polls that store, so a Mongo drain worker never re-creates them in Mongo.
      if (config.queueBackend === config.systemJobsBackend) {
        await CleanupExpiredPasswordRecoveriesJobScheduler.default().ensureScheduled();
        logger.info('Ensured CleanupExpiredPasswordRecoveriesJob is scheduled');

        await CleanupExpiredCaptchasJobScheduler.default().ensureScheduled();
        logger.info('Ensured CleanupExpiredCaptchasJob is scheduled');

        await ActivityLogComposition.ensureArchivingScheduled();
        logger.info('Ensured ScheduleActivityLogArchivesJob is scheduled');
      }

      if (standAloneProcess) {
        registerEventListeners(applicationEventsBus);
        logger.info('Registered event listeners');
      }

      process.on('SIGINT', async () => {
        logger.info('SIGINT received. Stopping worker');
        await queueWorker.stop();
      });

      process.on('SIGTERM', async () => {
        logger.info('SIGTERM received. Stopping worker');
        await queueWorker.stop();
      });

      logger.info('Queue worker started');
      await queueWorker.start();
      logger.info('Queue worker stopped');

      await DB.disconnect();
      logger.info('Disconected from MongoDB');
      await PostgresDB.disconnect();
      logger.info('Disconected from postgres');
      await Redis.disconnect();
      logger.info('Disconected from redis');
    })
    .catch(async e => {
      captureError(e);
      await close(2000);
      process.exit(1);
    });
}

export { setupQueueWorker, register, jobLogWriter };
