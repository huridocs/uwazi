/* eslint-disable max-statements */
/* eslint-disable no-void */
/* eslint-disable max-classes-per-file */
import { ApplicationError, ExternalServiceError, ValidationError } from '#errors';
import { createMockLogger } from '#api/core/libs/logger/infrastructure/MockLogger.js';
import {
  Dispatchable,
  HeartbeatCallback,
  JobInfo,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { DefaultTestingQueueAdapter } from '#api/core/libs/queue/configuration/factories.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { NamespacedDispatcher } from '../NamespacedDispatcher.js';
import { QueueWorker } from '../QueueWorker.js';
import { createSignals } from './Signals.js';
import { NonRetryableJobError } from '../errors.js';

class ThingMissing extends ApplicationError {
  constructor() {
    super({ code: 'thing.missing', template: 'Thing not found' });
  }
}

class TestJob implements Dispatchable {
  static shouldFail = false;

  static failure?: Error;

  private signal: (index: string) => void;

  private JobSpy: (result: {
    params: { aNumber: number };
    jobInfo: {
      retryCount: number;
      maxRetries: number;
    };
  }) => void;

  constructor(
    signal: (index: string) => void,
    jobSpy: (result: {
      params: { aNumber: number };
      jobInfo: { retryCount: number; maxRetries: number };
    }) => void
  ) {
    this.signal = signal;
    this.JobSpy = jobSpy;
  }

  async handleDispatch(
    _heartbeat: HeartbeatCallback,
    params: { aNumber: number },
    jobInfo: JobInfo
  ): Promise<void> {
    this.signal(`starting-${params.aNumber}`);
    if (TestJob.shouldFail) {
      throw new Error('Job failed');
    }
    if (TestJob.failure) {
      throw TestJob.failure;
    }
    this.JobSpy({ params, jobInfo });
    this.signal(`ending-${params.aNumber}`);
  }
}

class FailJob implements Dispatchable {
  // eslint-disable-next-line class-methods-use-this
  async handleDispatch(): Promise<void> {
    throw new Error('failing');
  }
}

// eslint-disable-next-line no-empty-function
const setUpWorker = async (onError?: () => void) => {
  type JobArgs = {
    namespace: string;
    params: { aNumber: number };
    jobInfo: { retryCount: number; maxRetries: number };
  };
  const jobArguments: JobArgs[] = [];
  const signals = createSignals();
  const adapter = DefaultTestingQueueAdapter();
  const logMock = createMockLogger();
  const worker = new QueueWorker('name', adapter, logMock, onError);
  worker.register(
    TestJob,
    async namespace =>
      new TestJob(signals.signal, result => jobArguments.push({ namespace, ...result }))
  );

  worker.register(FailJob, async () => new FailJob());

  return { worker, jobArguments, signals, adapter, logMock };
};

beforeEach(async () => {
  await testingEnvironment.setUp({});
});

afterAll(async () => {
  await testingEnvironment.tearDown();
});

it('should process all the jobs', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher1 = new NamespacedDispatcher('namespace1', 'name', adapter);
  const dispatcher2 = new NamespacedDispatcher('namespace2', 'name', adapter);

  const { worker, signals, jobArguments } = await setUpWorker();

  await dispatcher1.dispatch(TestJob, { aNumber: 1 });
  await dispatcher2.dispatch(TestJob, { aNumber: 2 });
  await dispatcher1.dispatch(TestJob, { aNumber: 3 });

  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();

  await dispatcher1.dispatch(TestJob, { aNumber: 4 });
  await dispatcher2.dispatch(TestJob, { aNumber: 5 });
  await dispatcher1.dispatch(TestJob, { aNumber: 6 });

  await signals.signaled('ending-6');
  await worker.stop();

  expect(jobArguments).toMatchObject([
    { namespace: 'namespace1', params: { aNumber: 1 } },
    { namespace: 'namespace2', params: { aNumber: 2 } },
    { namespace: 'namespace1', params: { aNumber: 3 } },
    { namespace: 'namespace1', params: { aNumber: 4 } },
    { namespace: 'namespace2', params: { aNumber: 5 } },
    { namespace: 'namespace1', params: { aNumber: 6 } },
  ]);
});

it('should pass jobInfo to the job', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher1 = new NamespacedDispatcher('namespace1', 'name', adapter);
  const dispatcher2 = new NamespacedDispatcher('namespace2', 'name', adapter);

  const { worker, signals, jobArguments } = await setUpWorker();

  await dispatcher1.dispatch(TestJob, { aNumber: 1 });
  await dispatcher2.dispatch(TestJob, { aNumber: 2 });

  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('ending-2');
  await worker.stop();

  expect(jobArguments).toMatchObject([
    { jobInfo: { namespace: 'namespace1', retryCount: 1, maxRetries: 5 } },
    { jobInfo: { namespace: 'namespace2', retryCount: 1, maxRetries: 5 } },
  ]);
});

it('should finish the in-progress job before stopping', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher1 = new NamespacedDispatcher('namespace1', 'name', adapter);
  const dispatcher2 = new NamespacedDispatcher('namespace2', 'name', adapter);

  const { worker, signals, jobArguments } = await setUpWorker();

  await dispatcher1.dispatch(TestJob, { aNumber: 1 });
  await dispatcher2.dispatch(TestJob, { aNumber: 2 });
  await dispatcher1.dispatch(TestJob, { aNumber: 3 });

  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();

  await signals.signaled('starting-2');
  await worker.stop();

  expect(jobArguments).toMatchObject([
    { namespace: 'namespace1', params: { aNumber: 1 } },
    { namespace: 'namespace2', params: { aNumber: 2 } },
  ]);
});

it('should retry job when it fails', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const dispatchOptions = { lockWindow: 1 };
  const onError = jest.fn();

  const { worker, signals, jobArguments } = await setUpWorker(onError);

  await dispatcher.dispatch(TestJob, { aNumber: 1 }, dispatchOptions);
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await dispatcher.dispatch(TestJob, { aNumber: 2 }, dispatchOptions);
  await dispatcher.dispatch(TestJob, { aNumber: 3 }, dispatchOptions);

  await signals.signaled('ending-2');
  TestJob.shouldFail = true;
  await signals.signaled('starting-3');
  TestJob.shouldFail = false;
  await signals.signaled('ending-3');
  await worker.stop();

  expect(jobArguments).toMatchObject([
    { namespace: 'namespace', params: { aNumber: 1 }, jobInfo: { retryCount: 1 } },
    { namespace: 'namespace', params: { aNumber: 2 }, jobInfo: { retryCount: 1 } },
    { namespace: 'namespace', params: { aNumber: 3 }, jobInfo: { retryCount: 2 } },
  ]);
});

it('should have a maximum number of retries', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const dispatchOptions = { lockWindow: 0, maxRetries: 2 };

  const { worker, signals } = await setUpWorker();

  await dispatcher.dispatch(TestJob, { aNumber: 1 }, dispatchOptions);
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await dispatcher.dispatch(TestJob, { aNumber: 2 }, dispatchOptions);

  await signals.signaled('ending-1');
  TestJob.shouldFail = true;
  await signals.signaled('starting-2', 2);
  await worker.stop();
  TestJob.shouldFail = false;

  expect(await adapter.pickJob('name')).toBeNull();
});

it.each([
  ['NonRetryableJobError', new NonRetryableJobError(new Error('Non retryable error'))],
  ['ApplicationError', new ThingMissing()],
  ['ValidationError', new ValidationError([{ pointer: '', type: 'a', template: 'b' }])],
])('should not retry jobs that throw a %s', async (_name, failure) => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const dispatchOptions = { lockWindow: 0 };
  const onError = jest.fn();

  const { worker, signals } = await setUpWorker(onError);

  await dispatcher.dispatch(TestJob, { aNumber: 1 }, dispatchOptions);
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await dispatcher.dispatch(TestJob, { aNumber: 2 }, dispatchOptions);

  await signals.signaled('ending-1');
  TestJob.failure = failure;
  await signals.signaled('starting-2');
  await worker.stop();
  TestJob.failure = undefined;

  expect(onError).toHaveBeenCalledWith(
    failure,
    expect.objectContaining({ job: expect.objectContaining({ name: TestJob.name, failed: true }) })
  );

  expect(await adapter.pickJob('name')).toBeNull();
});

it('should retry jobs that throw an ExternalServiceError', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const { worker, signals } = await setUpWorker(jest.fn());

  TestJob.failure = new ExternalServiceError('s3', { cause: new Error('SlowDown') });
  await dispatcher.dispatch(TestJob, { aNumber: 1 }, { lockWindow: 0, maxRetries: 2 });
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('starting-1', 2);
  TestJob.failure = undefined;
  await worker.stop();
});

it('should report error and continue if a job fails', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const onError = jest.fn();

  const { worker, signals, jobArguments } = await setUpWorker(onError);

  await dispatcher.dispatch(TestJob, { aNumber: 1 });
  await dispatcher.dispatch(TestJob, { aNumber: 2 });
  await dispatcher.dispatch(FailJob, undefined);
  await dispatcher.dispatch(TestJob, { aNumber: 3 });

  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();

  await signals.signaled('ending-3');
  await worker.stop();

  expect(onError).toHaveBeenCalledWith(
    new Error('failing'),
    expect.objectContaining({ job: expect.objectContaining({ name: FailJob.name }) })
  );

  expect(jobArguments).toMatchObject([
    { namespace: 'namespace', params: { aNumber: 1 } },
    { namespace: 'namespace', params: { aNumber: 2 } },
    { namespace: 'namespace', params: { aNumber: 3 } },
  ]);
});

it('should log errors by default when no onError callback is passed', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);

  const { worker, signals, jobArguments, logMock } = await setUpWorker();

  await dispatcher.dispatch(FailJob, undefined);
  await dispatcher.dispatch(TestJob, { aNumber: 1 });
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('ending-1');
  await worker.stop();

  expect(logMock.error).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({ job: expect.objectContaining({ name: FailJob.name }) })
  );

  expect(jobArguments).toMatchObject([
    { namespace: 'namespace', params: { aNumber: 1 }, jobInfo: { retryCount: 1, maxRetries: 5 } },
  ]);
});

it('should double the lockWindow time on every retry', async () => {
  const initialLockWindow = 1;
  const maxRetries = 3;
  const dispatcher = new NamespacedDispatcher('namespace', 'name', DefaultTestingQueueAdapter());
  const dispatchOptions = { lockWindow: initialLockWindow, maxRetries };

  const { adapter, worker, signals } = await setUpWorker();
  const lockWindows: number[] = [];

  const originalPickJob = adapter.pickJob.bind(adapter);
  adapter.pickJob = async queueName => {
    const job = await originalPickJob(queueName);
    if (job) {
      lockWindows.push(job.options.lockWindow);
    }
    return job;
  };

  await dispatcher.dispatch(TestJob, { aNumber: 1 }, dispatchOptions);
  TestJob.shouldFail = true;

  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('starting-1', maxRetries);
  await worker.stop();
  TestJob.shouldFail = false;

  expect(lockWindows).toEqual([initialLockWindow, initialLockWindow * 2, initialLockWindow * 4]);
});

it('should make a failed job with a retry delay available again after that delay', async () => {
  const retryDelay = 60000;
  const { adapter, worker, signals } = await setUpWorker();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const updateLockWindowSpy = jest.spyOn(adapter, 'updateLockWindow');

  await dispatcher.dispatch(
    TestJob,
    { aNumber: 1 },
    { lockWindow: 1000, maxRetries: 2, retryDelay }
  );
  TestJob.shouldFail = true;

  const before = Date.now();
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('starting-1');
  await worker.stop();
  TestJob.shouldFail = false;

  expect(updateLockWindowSpy).toHaveBeenCalledWith(
    expect.objectContaining({ retryCount: 1 }),
    2000,
    expect.any(Number)
  );
  const [, , retryAt] = updateLockWindowSpy.mock.calls[0];
  expect(retryAt).toBeGreaterThanOrEqual(before + retryDelay);
  expect(retryAt).toBeLessThanOrEqual(Date.now() + retryDelay);
});

it('should not update lock window when job reaches max retries', async () => {
  const initialLockWindow = 1;
  const maxRetries = 2;

  const { adapter, worker, signals } = await setUpWorker();

  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);
  const dispatchOptions = { lockWindow: initialLockWindow, maxRetries };

  const updateLockWindowSpy = jest.spyOn(adapter, 'updateLockWindow');
  const markJobAsFailedSpy = jest.spyOn(adapter, 'markJobAsFailed');

  await dispatcher.dispatch(TestJob, { aNumber: 1 }, dispatchOptions);
  TestJob.shouldFail = true;

  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('starting-1', maxRetries);
  await worker.stop();
  TestJob.shouldFail = false;

  expect(updateLockWindowSpy).toHaveBeenCalledWith(
    expect.objectContaining({ retryCount: 1 }),
    initialLockWindow * 2
  );

  expect(markJobAsFailedSpy).toHaveBeenCalledWith(expect.objectContaining({ retryCount: 2 }));

  expect(updateLockWindowSpy).toHaveBeenCalledTimes(1);
});

it('should pass the whole job, including params, to the logger', async () => {
  const adapter = DefaultTestingQueueAdapter();
  const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);

  const { worker, signals, logMock } = await setUpWorker();

  await dispatcher.dispatch(TestJob, { aNumber: 1 });
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  worker.start();
  await signals.signaled('ending-1');
  await worker.stop();

  expect(logMock.info).toHaveBeenCalledWith(
    'Processing job',
    expect.objectContaining({ job: expect.objectContaining({ params: { aNumber: 1 } }) })
  );
  expect(logMock.info).toHaveBeenCalledWith(
    'Job processed',
    expect.objectContaining({ job: expect.objectContaining({ params: { aNumber: 1 } }) })
  );
});

describe('dispatchMany', () => {
  it('should process jobs dispatched in batch efficiently', async () => {
    const adapter = DefaultTestingQueueAdapter();
    const dispatcher = new NamespacedDispatcher('namespace', 'name', adapter);

    const { worker, signals, jobArguments } = await setUpWorker();

    await dispatcher.dispatchMany(async dispatch => {
      const entities = await Promise.resolve([
        { id: 1, data: 'first' },
        { id: 2, data: 'second' },
        { id: 3, data: 'third' },
      ]);

      entities.forEach(entity => {
        dispatch(TestJob, { aNumber: entity.id });
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    worker.start();

    await signals.signaled('ending-3');
    await worker.stop();

    expect(jobArguments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ namespace: 'namespace', params: { aNumber: 1 } }),
        expect.objectContaining({ namespace: 'namespace', params: { aNumber: 2 } }),
        expect.objectContaining({ namespace: 'namespace', params: { aNumber: 3 } }),
      ])
    );

    expect(jobArguments).toHaveLength(3);

    expect(await adapter.pickJob('name')).toBeNull();
  });
});
