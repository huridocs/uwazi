// oxlint-disable max-lines
/* eslint-disable max-statements */
import { TenantMigrationRunner } from '#api/core/infrastructure/mongodb/TenantMigrationRunner.js';
import { MigrationJob } from '#api/core/infrastructure/jobs/MigrationJob.js';
import { createMockLogger } from '#api/core/libs/logger/infrastructure/MockLogger.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { tenants } from '#api/tenants/tenantContext.js';
import { testingDB } from '#api/utils/testing_db.js';
import { MigrateResult, PgMigrator } from '../../postgresql/PgMigrator.js';

class FakePgMigrator {
  private currentVersion: number;

  private appliedDeltas: number[];

  private maxDelta: number;

  constructor({
    currentVersion = 0,
    appliedDeltas = [],
    maxDelta = 1,
  }: { currentVersion?: number; appliedDeltas?: number[]; maxDelta?: number } = {}) {
    this.currentVersion = currentVersion;
    this.appliedDeltas = appliedDeltas;
    this.maxDelta = maxDelta;
  }

  async getCurrentVersion(): Promise<number> {
    return this.currentVersion;
  }

  async status(): Promise<{ applied: number[]; pending: unknown[] }> {
    return { applied: this.appliedDeltas, pending: [] };
  }

  async migrate({ until }: { until?: number } = {}): Promise<MigrateResult> {
    const target = Math.min(until ?? this.maxDelta, this.maxDelta);
    const deltas: number[] = [];
    for (let delta = this.currentVersion + 1; delta <= target; delta += 1) {
      this.appliedDeltas.push(delta);
      deltas.push(delta);
      this.currentVersion = delta;
    }
    return { applied: deltas, reindexTenants: [] };
  }
}

type MigrationCatalogueEntry = {
  delta: number;
  requiresSchema?: number;
  reindex?: boolean;
};

const createFakeRunner = (options: {
  migrations: MigrationCatalogueEntry[];
  failDelta?: number;
  tenantExists?: boolean | ((tenant: { name?: string; dbName: string }) => boolean);
}): TenantMigrationRunner => {
  const dbForTenant = (tenant: { dbName: string }) => testingDB.db(tenant.dbName);

  const appliedDeltas = async (tenant: { dbName: string }) => {
    const docs = await dbForTenant(tenant).collection('migrations').find().toArray();
    return new Set(docs.map(doc => doc.delta));
  };

  const tenantExists = (tenant: { name?: string; dbName: string }) => {
    if (typeof options.tenantExists === 'function') {
      return options.tenantExists(tenant);
    }
    return options.tenantExists !== false;
  };

  return {
    async tenantExists(tenant: { name?: string; dbName: string }) {
      return tenantExists(tenant);
    },

    async getPendingMigrations(tenant: { name?: string; dbName: string }, schemaVersion: number) {
      if (!tenantExists(tenant)) {
        return { runnable: [], blocked: null };
      }

      const applied = await appliedDeltas(tenant);
      const pending = options.migrations.filter(migration => !applied.has(migration.delta));
      const runnable: MigrationCatalogueEntry[] = [];
      let blocked: { delta: number; requiresSchema: number } | null = null;

      for (const migration of pending) {
        if (migration.requiresSchema && migration.requiresSchema > schemaVersion) {
          blocked = { delta: migration.delta, requiresSchema: migration.requiresSchema };
          break;
        }
        runnable.push({ delta: migration.delta, requiresSchema: migration.requiresSchema });
      }

      return { runnable, blocked };
    },

    async migrateDelta(
      tenant: { dbName: string },
      delta: number,
      schemaVersion: number
    ): Promise<
      import('#api/core/infrastructure/mongodb/TenantMigrationRunner.js').TenantMigrationResult
    > {
      const migration = options.migrations.find(m => m.delta === delta);
      if (!migration) {
        return { status: 'done' };
      }
      if (migration.requiresSchema && migration.requiresSchema > schemaVersion) {
        return {
          status: 'blocked',
          blocked: { delta, requiresSchema: migration.requiresSchema },
        };
      }
      if (options.failDelta === delta) {
        throw new Error('migration failed');
      }
      if ((await appliedDeltas(tenant)).has(delta)) {
        return { status: 'done' };
      }
      await dbForTenant(tenant).collection('migrations').insertOne({ delta });
      return {
        status: 'applied',
        migration: { delta, reindex: migration.reindex ?? false },
      };
    },
  };
};

type MigrationRegistry = {
  [name: string]: () => Promise<MigrationJob>;
};

const createTestDispatcher = (
  registry: MigrationRegistry,
  heartbeat: jest.Mock
): JobsDispatcher => ({
  async dispatch(dispatchable, params) {
    const factory = registry[dispatchable.name];
    if (!factory) {
      throw new Error(`Unregistered job ${dispatchable.name}`);
    }
    const job = await factory();
    await job.handleDispatch(heartbeat, params, {
      retryCount: 0,
      maxRetries: 0,
      namespace: 'system',
    });
  },
  async dispatchMany() {},
  async deleteByParams() {},
  async cancelByParams() {},
  async countByName() {
    return 0;
  },
  async countActiveByParams() {
    return 0;
  },
});

const createJobFactory = (deps: {
  runner?: TenantMigrationRunner;
  pgMigrator?: FakePgMigrator | PgMigrator;
  logger?: ReturnType<typeof createMockLogger>;
  reindexTenant?: jest.Mock;
  syncSystemUITranslationsTenant?: jest.Mock;
  heartbeat?: jest.Mock;
  tenantsManager?: any;
}) => {
  const dispatcherRegistry: MigrationRegistry = {};
  const heartbeat = deps.heartbeat || jest.fn();
  const syncSystemUITranslationsTenant = deps.syncSystemUITranslationsTenant || jest.fn();
  const dispatcher = createTestDispatcher(dispatcherRegistry, heartbeat);

  const tenantsManager = deps.tenantsManager || {
    tenants: { default: { name: 'default', dbName: testingDB.dbName } },
    current() {
      return this.tenants.default;
    },
    async run(fn: () => Promise<void>, tenantName = 'default') {
      return tenants.run(fn, tenantName);
    },
    async setMaintenance(_tenantName: string, _maintenance: boolean) {},
  };

  dispatcherRegistry.MigrationJob = async () =>
    new MigrationJob({
      runner: deps.runner || createFakeRunner({ migrations: [] }),
      pgMigrator: (deps.pgMigrator as any) || new FakePgMigrator(),
      logger: deps.logger || createMockLogger(),
      dispatcher,
      reindexTenant: deps.reindexTenant || jest.fn(),
      syncSystemUITranslationsTenant,
      tenantsManager,
    });

  return { dispatcher, registry: dispatcherRegistry, heartbeat, syncSystemUITranslationsTenant };
};

const defaultCatalogue: MigrationCatalogueEntry[] = [
  { delta: 1 },
  { delta: 2, reindex: true },
  { delta: 3, requiresSchema: 100 },
  { delta: 10 },
];

const saveMigration = async (delta: number) => {
  await testingDB.db(testingDB.dbName).collection('migrations').insertOne({ delta });
};

const appliedDeltas = async () =>
  (await testingDB.db(testingDB.dbName).collection('migrations').find().toArray())
    .map(m => m.delta)
    .sort((a, b) => a - b);

const emptyResults = () => ({ appliedDataDeltas: [], appliedSchemaDeltas: [] });

describe('MigrationJob', () => {
  beforeAll(async () => {
    // no ES needed: reindexTenant is always mocked in this spec
    await testingEnvironment.setUp({});
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  beforeEach(async () => {
    await testingDB.clear();
  });

  it('should apply the next data migration on the tenant and dispatch itself', async () => {
    const logger = createMockLogger();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      logger,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });
    const dispatchSpy = jest.spyOn(dispatcher, 'dispatch');

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(await appliedDeltas()).toEqual([1, 2, 3, 10]);

    // the last dispatch is the job that only reindexes, handed off by the one that applied delta 10
    expect(dispatchSpy).toHaveBeenCalledTimes(5);
    const lastCall = dispatchSpy.mock.calls[4][1] as {
      reindexTenants: string[];
      results: { appliedDataDeltas: number[]; appliedSchemaDeltas: number[] };
    };
    expect(lastCall.reindexTenants).toEqual(['default']);
  });

  it('should carry the correlation id of the run to every job it dispatches', async () => {
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      logger: createMockLogger(),
      reindexTenant: jest.fn(),
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });
    const dispatchSpy = jest.spyOn(dispatcher, 'dispatch');

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
      correlationId: 'run-1',
    });

    const correlationIds = dispatchSpy.mock.calls.map(
      call => (call[1] as { correlationId?: string }).correlationId
    );
    expect(correlationIds.length).toBeGreaterThan(1);
    expect(new Set(correlationIds)).toEqual(new Set(['run-1']));
  });

  it('should advance schema when data migration is blocked', async () => {
    await saveMigration(1);
    await saveMigration(2);

    const logger = createMockLogger();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 99, maxDelta: 100 });
    const { dispatcher } = createJobFactory({
      logger,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(await pgMigrator.getCurrentVersion()).toBe(100);
    expect(await appliedDeltas()).toEqual([1, 2, 3, 10]);
  });

  it('should advance schema using tenant [1] when [0] is the seeded default', async () => {
    const logger = createMockLogger();
    const pgMigrator = new FakePgMigrator({ currentVersion: 99, maxDelta: 100 });
    const tenantsManager = {
      tenants: {
        default: { name: 'default', dbName: 'seed' },
        cluster: { name: 'cluster', dbName: testingDB.dbName },
      },
      currentName: 'default',
      current() {
        return this.tenants[this.currentName as 'default' | 'cluster'];
      },
      async run(fn: () => Promise<void>, tenantName = 'default') {
        this.currentName = tenantName;
        return fn();
      },
      async setMaintenance() {},
    };
    const { dispatcher } = createJobFactory({
      logger,
      pgMigrator,
      tenantsManager,
      runner: createFakeRunner({
        migrations: defaultCatalogue,
        tenantExists: tenant => tenant.name !== 'default',
      }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(await pgMigrator.getCurrentVersion()).toBe(100);
    expect(await appliedDeltas()).toEqual([1, 2, 3, 10]);
  });

  it('should run all pending data migrations then remaining schema migrations and stop', async () => {
    const logger = createMockLogger();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 0, maxDelta: 100 });
    const { dispatcher } = createJobFactory({
      logger,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });
    const dispatchSpy = jest.spyOn(dispatcher, 'dispatch');

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(await appliedDeltas()).toEqual([1, 2, 3, 10]);

    // the last dispatch is the job that only reindexes, handed off by the one that applied delta 10
    expect(dispatchSpy).toHaveBeenCalledTimes(5);
    const lastCall = dispatchSpy.mock.calls[4][1] as {
      reindexTenants: string[];
      results: { appliedDataDeltas: number[]; appliedSchemaDeltas: number[] };
    };
    expect(lastCall.reindexTenants).toEqual(['default']);
    expect(lastCall.results.appliedSchemaDeltas).toHaveLength(100);

    expect(reindexTenant).toHaveBeenCalledTimes(1);
  });

  it('should skip already applied migrations on retry', async () => {
    await saveMigration(1);

    const logger = createMockLogger();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      logger,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });
    const dispatchSpy = jest.spyOn(dispatcher, 'dispatch');

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(await appliedDeltas()).toEqual([1, 2, 3, 10]);
    expect(dispatchSpy).toHaveBeenCalledTimes(4);
  });

  it('should log migration lifecycle events', async () => {
    const logger = createMockLogger();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      logger,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    const infoMessages = (logger.info as jest.Mock).mock.calls.map(
      ([message]: [string]) => message
    );
    expect(infoMessages).toEqual(expect.arrayContaining(['Starting migration job']));
    expect(infoMessages).toEqual(expect.arrayContaining(['Current schema version: 100']));
    expect(infoMessages).toEqual(
      expect.arrayContaining([expect.stringContaining('Migration run complete')])
    );
    expect(infoMessages).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Mongo data migrations applied: [1, 2, 3, 10]'),
      ])
    );
    expect(infoMessages).toEqual(
      expect.arrayContaining([expect.stringContaining('Postgres migrations applied: [none]')])
    );
    expect(infoMessages).toEqual(
      expect.arrayContaining([expect.stringContaining('Reindexed tenants: [default]')])
    );
  });

  it('should not log per-tenant migration details', async () => {
    const logger = createMockLogger();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      logger,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    const infoMessages = (logger.info as jest.Mock).mock.calls.map(
      ([message]: [string]) => message
    );
    expect(infoMessages).not.toEqual(
      expect.arrayContaining([expect.stringContaining('Applying migration')])
    );
    expect(infoMessages).not.toEqual(
      expect.arrayContaining([expect.stringContaining('successfully applied on tenant')])
    );
    expect(infoMessages).not.toEqual(
      expect.arrayContaining([expect.stringContaining('already applied on tenant')])
    );
    expect(infoMessages).toEqual(
      expect.arrayContaining([expect.stringContaining('Applied data migration')])
    );
  });

  it('should heartbeat after each tenant migration', async () => {
    const heartbeat = jest.fn();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      heartbeat,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({
        migrations: [{ delta: 1 }, { delta: 2 }, { delta: 3 }, { delta: 10 }],
      }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(heartbeat).toHaveBeenCalledTimes(5);
  });

  it('should heartbeat after each tenant reindex', async () => {
    const heartbeat = jest.fn();
    const reindexTenant = jest.fn();
    const pgMigrator = new FakePgMigrator({ currentVersion: 100 });
    const { dispatcher } = createJobFactory({
      heartbeat,
      reindexTenant,
      pgMigrator,
      runner: createFakeRunner({ migrations: defaultCatalogue }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(reindexTenant).toHaveBeenCalledTimes(1);
    expect(heartbeat).toHaveBeenCalledTimes(6);
  });

  it('should sync system UI translations for every tenant after migrations complete', async () => {
    const syncSystemUITranslationsTenant = jest.fn();
    const heartbeat = jest.fn();
    const tenantsManager = {
      tenants: {
        default: { name: 'default', dbName: testingDB.dbName },
        cluster: { name: 'cluster', dbName: testingDB.dbName },
      },
      currentName: 'default',
      current() {
        return this.tenants[this.currentName as 'default' | 'cluster'];
      },
      async run(fn: () => Promise<void>, tenantName = 'default') {
        this.currentName = tenantName;
        return fn();
      },
      async setMaintenance() {},
    };
    const { dispatcher } = createJobFactory({
      syncSystemUITranslationsTenant,
      heartbeat,
      tenantsManager,
      pgMigrator: new FakePgMigrator({ currentVersion: 100 }),
      runner: createFakeRunner({ migrations: [] }),
    });

    await dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: emptyResults(),
    });

    expect(syncSystemUITranslationsTenant).toHaveBeenCalledTimes(2);
    expect(syncSystemUITranslationsTenant.mock.calls.map(([name]) => name)).toEqual([
      'default',
      'cluster',
    ]);
    expect(heartbeat).toHaveBeenCalledTimes(2);
  });
});
