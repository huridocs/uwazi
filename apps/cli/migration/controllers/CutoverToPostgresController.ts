import type { Db } from 'mongodb';
import { config } from '#api/config.js';
import { copyArchivedTenants } from '#api/core/infrastructure/postgresql/migrations/copyArchivedTenants.js';
import { copyHttpSessions } from '#api/core/infrastructure/postgresql/migrations/copyHttpSessions.js';
import { copyJobs } from '#api/core/infrastructure/postgresql/migrations/copyJobs.js';
import { copyTenants } from '#api/core/infrastructure/postgresql/migrations/copyTenants.js';
import { TenantWriteFence } from '#api/core/infrastructure/postgresql/migrations/TenantWriteFence.js';
import { runMigrationConfig } from '#api/core/infrastructure/postgresql/migrations/runMigrationConfig.js';
import {
  COLLECTIONS,
  FLAG_GROUPS,
} from '#api/core/infrastructure/postgresql/migrations/collections.js';
import { DB } from '#api/odm/index.js';
import { tenants } from '#api/tenants/index.js';
import { TenantUseCasesFactory } from '#api/tenants/infrastructure/TenantUseCasesFactory.js';
import { TenantsDataSourceFactory } from '#api/tenants/infrastructure/TenantsDataSourceFactory.js';
import { CliTenancy } from '../../tenancy/CliTenancy.js';
import type { CutoverToPostgresInput, CutoverToPostgresOutput } from '../contracts.js';
import { CutoverIncomplete } from '../errors/CutoverIncomplete.js';

const QUIET_TIMEOUT_SECONDS = 300;

const settleSeconds = (input: CutoverToPostgresInput): number =>
  input.settleSeconds ?? config.tenantsPollIntervalSeconds * 2 + 10;

/** Copies the postgresCore collections in order, counting those that actually migrated. */
async function copyCollections(
  mongoDb: Db,
  name: string,
  input: CutoverToPostgresInput
): Promise<number> {
  let migrated = 0;

  for (const collectionName of FLAG_GROUPS.postgresCore) {
    // eslint-disable-next-line no-await-in-loop
    const result = await runMigrationConfig({
      mongoDb,
      tenantId: name,
      migration: COLLECTIONS[collectionName],
      options: { force: input.force },
    });
    if (!result.skipped) {
      migrated += 1;
    }
  }

  return migrated;
}

/** Waits until the tenant's Mongo database is quiet, then copies its collections. */
async function copyUnderFence(
  mongoDb: Db,
  name: string,
  input: CutoverToPostgresInput
): Promise<number> {
  const fence = new TenantWriteFence(mongoDb);
  await fence.start();
  try {
    await fence.waitUntilQuiet({
      quietMs: settleSeconds(input) * 1000,
      timeoutMs: (input.settleTimeout ?? QUIET_TIMEOUT_SECONDS) * 1000,
    });
    const migrated = await copyCollections(mongoDb, name, input);
    fence.assertNoWrites();
    return migrated;
  } finally {
    await fence.stop();
  }
}

/** Copies a tenant's collections inside its execution context. */
async function copyTenantCollections(name: string, input: CutoverToPostgresInput): Promise<number> {
  let migrated = 0;

  await tenants.run(async () => {
    const mongoDb = DB.mongodb_Db(tenants.current().dbName);
    migrated = await copyUnderFence(mongoDb, name, input);
  }, name);

  return migrated;
}

/** Undoes the flag and maintenance writes after a tenant fails. */
async function rollbackTenant(name: string): Promise<void> {
  await TenantUseCasesFactory.setTenantFeatureFlags()
    .execute({ name, featureFlags: { postgresCore: false } })
    .catch(() => {});
  await TenantUseCasesFactory.setTenantMaintenance()
    .execute({ name, maintenance: false })
    .catch(() => {});
}

/** Sets maintenance, activates postgresCore, copies, then clears maintenance. */
async function migrateRegisteredTenant(
  name: string,
  input: CutoverToPostgresInput
): Promise<number> {
  await TenantUseCasesFactory.setTenantMaintenance().execute({ name, maintenance: true });
  let collectionsMigrated: number;
  try {
    await TenantUseCasesFactory.setTenantFeatureFlags().execute({
      name,
      featureFlags: { postgresCore: true },
    });
    collectionsMigrated = await copyTenantCollections(name, input);
  } catch (error) {
    await rollbackTenant(name);
    throw error;
  }
  // Clear maintenance only after the copy succeeds. A clear failure must not roll back a
  // successful copy, so this sits outside the try.
  await TenantUseCasesFactory.setTenantMaintenance().execute({ name, maintenance: false });
  return collectionsMigrated;
}

/** Copies a tenant, flipping its registry flag only when it has a registry row. */
async function migrateTenant(name: string, input: CutoverToPostgresInput): Promise<number> {
  const stored = await TenantsDataSourceFactory.default().getByName(name);

  // A single-tenant instance has no registry row: its postgresCore flag comes from the
  // environment and there is nothing to put under maintenance, so just copy.
  if (!stored) {
    return copyTenantCollections(name, input);
  }

  return migrateRegisteredTenant(name, input);
}

/** Runs the cutover for every tenant, one after the other, collecting outcomes. */
async function migrateEachTenant(
  tenantNames: string[],
  input: CutoverToPostgresInput
): Promise<{
  migrated: CutoverToPostgresOutput['migrated'];
  failed: CutoverToPostgresOutput['failed'];
}> {
  const migrated: CutoverToPostgresOutput['migrated'] = [];
  const failed: CutoverToPostgresOutput['failed'] = [];

  for (const name of tenantNames) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const collectionsMigrated = await migrateTenant(name, input);
      migrated.push({ name, collectionsMigrated });
    } catch (error) {
      failed.push({ name, error: error instanceof Error ? error.message : String(error) });
    }
  }

  return { migrated, failed };
}

/** Copies the shared sessions, jobs and tenant registries. */
async function copySharedData(): Promise<{
  sessions: CutoverToPostgresOutput['sessions'];
  jobs: CutoverToPostgresOutput['jobs'];
  tenants: CutoverToPostgresOutput['tenants'];
  archivedTenants: CutoverToPostgresOutput['archivedTenants'];
}> {
  const sharedDb = DB.mongodb_Db(config.SHARED_DB);
  const sessions = await copyHttpSessions(sharedDb);
  const jobs = await copyJobs(sharedDb);
  const registry = await copyTenants(sharedDb);
  const archived = await copyArchivedTenants(sharedDb);
  return { sessions, jobs, tenants: registry, archivedTenants: archived };
}

class CutoverToPostgresController {
  static async handle(input: CutoverToPostgresInput): Promise<CutoverToPostgresOutput> {
    // Load the registry through the data source, not tenants.setupTenants(): the latter opens a
    // change stream that would keep the CLI process alive after the command finishes.
    const tenantNames = (await CliTenancy.all()).map(({ name }) => name).sort();
    const { migrated, failed } = await migrateEachTenant(tenantNames, input);

    // Copied after the flag flips so the Postgres registry records postgresCore: true.
    const shared = await copySharedData();

    if (failed.length > 0) {
      throw new CutoverIncomplete(failed);
    }

    return { ...shared, migrated, failed };
  }
}

export { CutoverToPostgresController };
