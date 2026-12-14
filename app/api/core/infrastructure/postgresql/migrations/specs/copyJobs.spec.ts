// oxlint-disable max-statements
import { Db, ObjectId } from 'mongodb';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingDB } from '#api/utils/testing_db.js';
import { copyJobs } from '../copyJobs.js';

type MongoJob = {
  _id: ObjectId;
  queue: string;
  name: string;
  namespace: string;
  params?: unknown;
  lockedUntil?: number;
  createdAt: number;
  retryCount?: number;
  failed?: boolean;
  options?: Record<string, unknown>;
};

const jobDocument = (namespace: string, overrides: Partial<MongoJob> = {}): MongoJob => ({
  _id: new ObjectId(),
  queue: 'background',
  name: `job-${namespace}`,
  namespace,
  params: { entity: 'entity-1' },
  lockedUntil: 1700000000000,
  createdAt: 1600000000000,
  retryCount: 2,
  failed: false,
  options: { lockWindow: 1000, maxRetries: 3 },
  ...overrides,
});

describe('copyJobs', () => {
  let mongo: Db;

  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true, postgresMirror: [] });
    if (!testingDB.mongodb) throw new Error('Testing mongodb not connected');
    mongo = testingDB.mongodb;
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  beforeEach(async () => {
    await mongo.collection<MongoJob>('jobs').deleteMany({});
    await testingEnvironment.pg.pool?.query('DELETE FROM jobs');
  });

  const rows = async () => {
    const result = await testingEnvironment.pg.pool?.query('SELECT * FROM jobs ORDER BY id');
    return result?.rows ?? [];
  };

  it('should copy jobs and derive tenant_id from the namespace, null for system jobs', async () => {
    await mongo
      .collection<MongoJob>('jobs')
      .insertMany([jobDocument('tenant-a'), jobDocument('tenant-b'), jobDocument('system')]);

    const result = await copyJobs(mongo);

    expect(result).toEqual({ copied: 3, alreadyPresent: 0 });
    const stored = await rows();
    expect(stored).toHaveLength(3);

    const tenantJob = stored.find(row => row.namespace === 'tenant-a')!;
    expect(tenantJob).toMatchObject({
      queue: 'background',
      name: 'job-tenant-a',
      namespace: 'tenant-a',
      params: { entity: 'entity-1' },
      options: { lockWindow: 1000, maxRetries: 3 },
      retryCount: 2,
      failed: false,
      tenant_id: 'tenant-a',
    });
    expect(Number(tenantJob.lockedUntil)).toBe(1700000000000);
    expect(Number(tenantJob.createdAt)).toBe(1600000000000);

    const systemJob = stored.find(row => row.namespace === 'system')!;
    expect(systemJob.tenant_id).toBeNull();
    expect(systemJob.name).toBe('job-system');
  });

  it('should leave a job Postgres already has and copy only the missing one', async () => {
    await mongo
      .collection<MongoJob>('jobs')
      .insertMany([jobDocument('tenant-a'), jobDocument('tenant-b')]);
    await copyJobs(mongo);
    await testingEnvironment.pg.pool?.query(
      `UPDATE jobs SET "retryCount" = 7 WHERE namespace = 'tenant-a'`
    );
    await mongo.collection<MongoJob>('jobs').insertOne(jobDocument('tenant-c'));

    const result = await copyJobs(mongo);
    const stored = await rows();

    expect(result).toEqual({ copied: 1, alreadyPresent: 2 });
    expect(stored.map(row => row.namespace).sort()).toEqual(['tenant-a', 'tenant-b', 'tenant-c']);
    expect(stored.find(row => row.namespace === 'tenant-a')?.retryCount).toBe(7);
  });

  it('should default the fields some jobs lack', async () => {
    await mongo.collection<MongoJob>('jobs').insertOne(
      jobDocument('tenant-a', {
        params: undefined,
        options: undefined,
        lockedUntil: undefined,
        retryCount: undefined,
        failed: undefined,
      })
    );

    await copyJobs(mongo);

    const [stored] = await rows();
    expect(stored.params).toEqual({});
    expect(stored.options).toEqual({});
    expect(Number(stored.lockedUntil)).toBe(0);
    expect(stored.retryCount).toBe(0);
    expect(stored.failed).toBe(false);
  });
});
