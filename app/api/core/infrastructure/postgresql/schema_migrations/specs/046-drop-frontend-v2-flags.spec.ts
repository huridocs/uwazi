import type { Pool } from 'pg';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { migration } from '../046-drop-frontend-v2-flags.js';

const TENANT_A = 'mig-046-a';
const TENANT_B = 'mig-046-b';
const TENANT_C = 'mig-046-c';

type Flags = Record<string, unknown>;

const insertTenant = async (pool: Pool, name: string, featureFlags: Flags) => {
  await pool.query(
    `INSERT INTO tenants
       ("name", "dbName", "indexName", "uploadedDocuments", "attachments", "customUploads", "activityLogs", "featureFlags")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      name,
      `${name}-db`,
      `${name}-index`,
      `${name}/documents`,
      `${name}/documents`,
      `${name}/custom_uploads`,
      `${name}/log`,
      JSON.stringify(featureFlags),
    ]
  );
};

const insertArchived = async (pool: Pool, name: string, featureFlags: Flags | null) => {
  await pool.query(
    `INSERT INTO archived_tenants ("name", "dbName", "indexName", "featureFlags", "status")
     VALUES ($1, $2, $3, $4, 'archived')`,
    [
      name,
      `${name}-db`,
      `${name}-index`,
      featureFlags === null ? null : JSON.stringify(featureFlags),
    ]
  );
};

const flagsOf = async (pool: Pool, table: string, name: string): Promise<Flags | null> => {
  const { rows } = await pool.query<{ featureFlags: Flags | null }>(
    `SELECT "featureFlags" FROM "${table}" WHERE "name" = $1`,
    [name]
  );
  return rows[0]?.featureFlags ?? null;
};

describe('046-drop-frontend-v2-flags', () => {
  let pool: Pool;

  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  beforeEach(async () => {
    const testPool = testingEnvironment.pg.pool;
    if (!testPool) throw new Error('PG pool not available');
    pool = testPool;
    await pool.query('DELETE FROM tenants WHERE "name" = ANY($1)', [
      [TENANT_A, TENANT_B, TENANT_C],
    ]);
    await pool.query('DELETE FROM archived_tenants WHERE "name" = ANY($1)', [
      [TENANT_A, TENANT_B, TENANT_C],
    ]);
  });

  afterEach(async () => {
    await pool.query('DELETE FROM tenants WHERE "name" = ANY($1)', [
      [TENANT_A, TENANT_B, TENANT_C],
    ]);
    await pool.query('DELETE FROM archived_tenants WHERE "name" = ANY($1)', [
      [TENANT_A, TENANT_B, TENANT_C],
    ]);
  });

  it('should drop the retired flags and leave every other flag', async () => {
    await insertTenant(pool, TENANT_A, {
      themeCustomization: true,
      featureFlagEntityViewerv2: true,
      featureFlagLibraryV2: false,
      postgresCore: true,
    });
    await insertTenant(pool, TENANT_B, { sync: true });
    await insertArchived(pool, TENANT_A, {
      themeCustomization: true,
      featureFlagLibraryV2: true,
      s3Storage: false,
    });
    await insertArchived(pool, TENANT_C, null);

    const { reindexed } = await testingEnvironment.pg.runDataMigration(migration, []);

    expect(await flagsOf(pool, 'tenants', TENANT_A)).toEqual({ postgresCore: true });
    expect(await flagsOf(pool, 'tenants', TENANT_B)).toEqual({ sync: true });
    expect(await flagsOf(pool, 'archived_tenants', TENANT_A)).toEqual({ s3Storage: false });
    expect(await flagsOf(pool, 'archived_tenants', TENANT_C)).toBeNull();
    expect(migration.reindex).toBe(false);
    expect(reindexed).toEqual([]);
  });

  it('should give the same result when run twice', async () => {
    await insertTenant(pool, TENANT_A, {
      themeCustomization: true,
      postgresCore: true,
    });

    await testingEnvironment.pg.runDataMigration(migration, []);
    const once = await flagsOf(pool, 'tenants', TENANT_A);

    await testingEnvironment.pg.runDataMigration(migration, []);

    expect(await flagsOf(pool, 'tenants', TENANT_A)).toEqual(once);
    expect(once).toEqual({ postgresCore: true });
  });
});
