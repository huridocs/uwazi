import { Db } from 'mongodb';

import { testingDB } from '#api/utils/testing_db.js';
import migration from '../index.js';

const NAMES = ['mig-217-a', 'mig-217-b', 'mig-217-c'];

let tenantDb: Db;
let shared: Db | undefined;

beforeAll(async () => {
  jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
});

afterAll(async () => {
  await testingDB.tearDown();
});

afterEach(async () => {
  if (!shared) return;
  await shared.collection('tenants').deleteMany({ name: { $in: NAMES } });
  await shared.collection('archives').deleteMany({ name: { $in: NAMES } });
});

describe('migration drop-frontend-v2-flags', () => {
  it('should have a delta number and no schema requirement', () => {
    expect(migration.delta).toBe(217);
    expect(migration.requiresSchema).toBe(0);
  });

  it('should drop the retired flags from tenants and archives and not reindex', async () => {
    await testingDB.setupFixturesAndContext({});
    tenantDb = testingDB.mongodb!;
    const sharedDb = testingDB.db('uwazi_shared_db_testing');
    shared = sharedDb;
    await sharedDb.collection('tenants').deleteMany({ name: { $in: NAMES } });
    await sharedDb.collection('archives').deleteMany({ name: { $in: NAMES } });
    await sharedDb.collection('tenants').insertMany([
      {
        name: 'mig-217-a',
        featureFlags: {
          themeCustomization: true,
          featureFlagEntityViewerv2: true,
          featureFlagLibraryV2: false,
          postgresCore: true,
        },
      },
      { name: 'mig-217-b', featureFlags: { sync: true } },
    ]);
    await sharedDb.collection('archives').insertMany([
      {
        name: 'mig-217-a',
        featureFlags: { themeCustomization: true, featureFlagLibraryV2: true, s3Storage: false },
      },
      { name: 'mig-217-c', featureFlags: { postgresCore: false } },
    ]);

    migration.reindex = true;
    await migration.up(tenantDb);

    const tenantA = await sharedDb.collection('tenants').findOne({ name: 'mig-217-a' });
    const tenantB = await sharedDb.collection('tenants').findOne({ name: 'mig-217-b' });
    const archivedA = await sharedDb.collection('archives').findOne({ name: 'mig-217-a' });
    const archivedC = await sharedDb.collection('archives').findOne({ name: 'mig-217-c' });

    expect(tenantA?.featureFlags).toEqual({ postgresCore: true });
    expect(tenantB?.featureFlags).toEqual({ sync: true });
    expect(archivedA?.featureFlags).toEqual({ s3Storage: false });
    expect(archivedC?.featureFlags).toEqual({ postgresCore: false });
    expect(migration.reindex).toBe(false);
  });

  it('should give the same result when run twice', async () => {
    await testingDB.setupFixturesAndContext({});
    tenantDb = testingDB.mongodb!;
    const sharedDb = testingDB.db('uwazi_shared_db_testing');
    shared = sharedDb;
    await sharedDb.collection('tenants').deleteMany({ name: { $in: NAMES } });
    await sharedDb.collection('tenants').insertOne({
      name: 'mig-217-a',
      featureFlags: { themeCustomization: true, postgresCore: true },
    });

    await migration.up(tenantDb);
    const once = await sharedDb.collection('tenants').findOne({ name: 'mig-217-a' });
    await migration.up(tenantDb);
    const twice = await sharedDb.collection('tenants').findOne({ name: 'mig-217-a' });

    expect(twice?.featureFlags).toEqual(once?.featureFlags);
    expect(once?.featureFlags).toEqual({ postgresCore: true });
  });
});
