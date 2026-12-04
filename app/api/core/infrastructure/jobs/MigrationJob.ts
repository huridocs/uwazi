import { PrivilegedJob } from '#api/core/infrastructure/jobs/PrivilegedJob.js';
import { Tenant, Tenants } from '#api/tenants/tenantContext.js';
import {
  Dispatchable,
  HeartbeatCallback,
  JobInfo,
  Params,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { Logger } from '#api/core/libs/logger/contracts/Logger.js';
import { PgMigrator } from '#api/core/infrastructure/postgresql/PgMigrator.js';
import {
  TenantMigrationResult,
  TenantMigrationRunner,
} from '#api/core/infrastructure/mongodb/TenantMigrationRunner.js';
import { QueueOptions } from '#api/core/libs/queue/application/QueueOptions.js';

type MigrationJobResults = {
  appliedDataDeltas: number[];
  appliedSchemaDeltas: number[];
};

type MigrationJobParams = {
  /** Tenant names that applied at least one migration flagged with `reindex: true` in this run */
  reindexTenants?: string[];
  results?: MigrationJobResults;
  /** The run this job belongs to: the worker puts it on the job's logs. */
  correlationId?: string;
};

type NormalizedParams = Required<Omit<MigrationJobParams, 'correlationId'>> &
  Pick<MigrationJobParams, 'correlationId'>;

type MigrationJobDeps = {
  runner: TenantMigrationRunner;
  pgMigrator: PgMigrator;
  logger: Logger;
  dispatcher: JobsDispatcher;
  reindexTenant: () => Promise<void>;
  tenantsManager: Tenants;
  syncSystemUITranslationsTenant: (tenantName: string) => Promise<void>;
};

@QueueOptions({ lockWindow: 1000 * 60 * 60, maxRetries: 3, retryDelay: 1000 * 60 * 5 })
@PrivilegedJob()
class MigrationJob implements Dispatchable {
  constructor(private deps: MigrationJobDeps) {}

  async handleDispatch(
    heartbeat: HeartbeatCallback,
    params: Params,
    _jobInfo?: JobInfo
  ): Promise<void> {
    const jobParams = this.normalizeParams(params as MigrationJobParams);

    try {
      await this.runJob(jobParams, heartbeat, MigrationJob.appliedCount(jobParams));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.deps.logger.error(`Migration failed: ${message}`);
      throw error;
    }
  }

  private async runJob(
    jobParams: NormalizedParams,
    heartbeat: HeartbeatCallback,
    appliedAtStart: number
  ): Promise<void> {
    this.deps.logger.info('Starting migration job');

    let schemaVersion = await this.deps.pgMigrator.getCurrentVersion();
    this.deps.logger.info(`Current schema version: ${schemaVersion}`);

    const nextDelta = await this.getNextGlobalDelta(schemaVersion);

    if (nextDelta === null) {
      await this.finishMigrationProcess(jobParams, heartbeat, appliedAtStart);
      return;
    }

    this.deps.logger.info(`Next data migration to apply: delta ${nextDelta}`, {
      delta: nextDelta,
    });

    const blockedInfo = await this.getBlockedInfo(nextDelta, schemaVersion);
    if (blockedInfo) {
      this.deps.logger.warning(
        `Mongo data migration ${nextDelta} blocked, requires Postgres version ${blockedInfo.requiresSchema}`,
        { delta: nextDelta, requiresSchema: blockedInfo.requiresSchema }
      );
      const appliedSchemas = await this.migrateSchema(
        jobParams,
        heartbeat,
        blockedInfo.requiresSchema
      );
      schemaVersion = await this.deps.pgMigrator.getCurrentVersion();
      this.deps.logger.info(`Applied Postgres migrations: [${appliedSchemas.join(', ')}]`, {
        targetSchema: blockedInfo.requiresSchema,
        applied: appliedSchemas,
        schemaVersion,
        delta: nextDelta,
      });
      this.deps.logger.info(`Data migration ${nextDelta} unblocked, applying now`, {
        delta: nextDelta,
        schemaVersion,
      });
    }

    const { reindexTenants: deltaReindexTenants, applied } = await this.runDeltaOnAllTenants(
      nextDelta,
      schemaVersion,
      heartbeat
    );
    const nextReindexTenants = Array.from(
      new Set([...jobParams.reindexTenants, ...deltaReindexTenants])
    );
    jobParams.reindexTenants = nextReindexTenants;

    if (applied && !jobParams.results.appliedDataDeltas.includes(nextDelta)) {
      jobParams.results.appliedDataDeltas.push(nextDelta);
    }

    if (applied) {
      this.deps.logger.info(`Applied data migration ${nextDelta}`, {
        delta: nextDelta,
        reindexTenants: nextReindexTenants,
      });
    } else {
      this.deps.logger.info(`Skipped data migration ${nextDelta} (already applied)`, {
        delta: nextDelta,
        reindexTenants: nextReindexTenants,
      });
    }

    const nextGlobalDelta = await this.getNextGlobalDelta(schemaVersion);
    if (nextGlobalDelta === null) {
      await this.finishMigrationProcess(jobParams, heartbeat, appliedAtStart);
      return;
    }

    this.deps.logger.info('Dispatching next migration job');
    await this.deps.dispatcher.dispatch(MigrationJob, {
      reindexTenants: nextReindexTenants,
      results: jobParams.results,
      correlationId: jobParams.correlationId,
    });
  }

  /** Runs Postgres migrations, recording what they applied and the tenants they ask to reindex. */
  private async migrateSchema(
    jobParams: NormalizedParams,
    heartbeat: HeartbeatCallback,
    until?: number
  ): Promise<number[]> {
    const { applied, reindexTenants } = await this.deps.pgMigrator.migrate({ until, heartbeat });
    jobParams.results.appliedSchemaDeltas.push(...applied);
    jobParams.reindexTenants = Array.from(
      new Set([...jobParams.reindexTenants, ...this.registeredTenants(reindexTenants)])
    );
    return applied;
  }

  /** Postgres rows can outlive their tenant: only registered tenants can be reindexed. */
  private registeredTenants(tenantNames: string[]): string[] {
    const unknown = tenantNames.filter(name => !this.deps.tenantsManager.tenants[name]);
    if (unknown.length > 0) {
      this.deps.logger.warning(
        `Skipping reindex for unregistered tenants: [${unknown.join(', ')}]`,
        { tenants: unknown }
      );
    }
    return tenantNames.filter(name => this.deps.tenantsManager.tenants[name]);
  }

  private normalizeParams(params: MigrationJobParams): NormalizedParams {
    return {
      reindexTenants: params.reindexTenants ?? [],
      results: params.results ?? { appliedDataDeltas: [], appliedSchemaDeltas: [] },
      correlationId: params.correlationId,
    };
  }

  private async getNextGlobalDelta(schemaVersion: number): Promise<number | null> {
    const tenantNames = Object.keys(this.deps.tenantsManager.tenants);
    let minDelta: number | null = null;

    const updateMinDelta = (delta: number) => {
      if (minDelta === null || delta < minDelta) {
        minDelta = delta;
      }
    };

    for (const tenantName of tenantNames) {
      // eslint-disable-next-line no-await-in-loop
      await this.deps.tenantsManager.run(async () => {
        const tenant = this.deps.tenantsManager.current();
        const { runnable, blocked } = await this.deps.runner.getPendingMigrations(
          tenant,
          schemaVersion
        );

        const firstPending = runnable[0] || (blocked ? { delta: blocked.delta } : null);
        if (firstPending) {
          updateMinDelta(firstPending.delta);
        }
      }, tenantName);
    }

    return minDelta;
  }

  private async getBlockedInfo(
    delta: number,
    schemaVersion: number
  ): Promise<{ delta: number; requiresSchema: number } | null> {
    const tenantNames = Object.keys(this.deps.tenantsManager.tenants);
    if (tenantNames.length === 0) return null;

    const probeTenant =
      tenantNames.length > 1 && tenantNames[0] === 'default' ? tenantNames[1] : tenantNames[0];

    let blocked: { delta: number; requiresSchema: number } | null = null;

    await this.deps.tenantsManager.run(async () => {
      const tenant = this.deps.tenantsManager.current();
      const { runnable, blocked: pendingBlocked } = await this.deps.runner.getPendingMigrations(
        tenant,
        schemaVersion
      );

      const isTargetBlocked =
        pendingBlocked &&
        pendingBlocked.delta === delta &&
        !runnable.some(migration => migration.delta === delta);

      if (isTargetBlocked) {
        blocked = pendingBlocked;
      }
    }, probeTenant);

    return blocked;
  }

  private async runDeltaOnAllTenants(
    delta: number,
    schemaVersion: number,
    heartbeat: HeartbeatCallback
  ): Promise<{ reindexTenants: string[]; applied: boolean }> {
    const tenantNames = Object.keys(this.deps.tenantsManager.tenants);
    const reindexTenants: string[] = [];
    const results: TenantMigrationResult[] = [];

    for (const tenantName of tenantNames) {
      // eslint-disable-next-line no-await-in-loop
      await this.deps.tenantsManager.run(async () => {
        const tenant = this.deps.tenantsManager.current();
        if (!(await this.deps.runner.tenantExists(tenant))) {
          this.deps.logger.info(
            `Skipping tenant '${tenantName}': no settings collection, tenant is not ready`
          );
          results.push({ status: 'done' });
          return;
        }
        const result = await this.deps.runner.migrateDelta(tenant, delta, schemaVersion);
        results.push(result);
        if (result.status === 'applied' && result.migration?.reindex === true) {
          reindexTenants.push(tenantName);
        }
      }, tenantName);

      // eslint-disable-next-line no-await-in-loop
      await heartbeat();

      const result = results[results.length - 1];
      if (result.status === 'blocked') {
        this.deps.logger.error(
          `Data migration ${delta} blocked on tenant '${tenantName}' after schema advance`,
          {
            delta,
            tenant: tenantName,
            requiresSchema: result.blocked?.requiresSchema,
          }
        );
        throw new Error(
          `Migration ${delta} is blocked on tenant ${tenantName} requiring schema ${result.blocked?.requiresSchema}`
        );
      }
    }

    const appliedMigration = results.find(r => r.status === 'applied')?.migration;

    return {
      reindexTenants,
      applied: appliedMigration !== undefined,
    };
  }

  private async finishMigrationProcess(
    jobParams: NormalizedParams,
    heartbeat: HeartbeatCallback,
    appliedAtStart: number
  ): Promise<void> {
    this.deps.logger.info(
      'No pending Mongo data migrations, running remaining Postgres migrations'
    );

    const appliedSchemas = await this.migrateSchema(jobParams, heartbeat);
    const schemaVersion = await this.deps.pgMigrator.getCurrentVersion();

    this.deps.logger.info(
      `Postgres migrations complete: applied [${appliedSchemas.join(', ') || 'none'}]`,
      {
        applied: appliedSchemas,
      }
    );

    if (await this.handOffReindex(jobParams, appliedAtStart)) return;

    if (jobParams.reindexTenants.length > 0) {
      this.deps.logger.info(
        `Reindex requested for tenants: [${jobParams.reindexTenants.join(', ')}]`,
        { tenants: jobParams.reindexTenants }
      );
      await this.reindexTenants(jobParams.reindexTenants, heartbeat);
    }

    if (await this.dispatchIfNewWorkAppeared(jobParams, schemaVersion)) return;

    await this.completeMigrationRun(jobParams, heartbeat);
  }

  private async completeMigrationRun(
    jobParams: NormalizedParams,
    heartbeat: HeartbeatCallback
  ): Promise<void> {
    await this.syncSystemUITranslations(heartbeat);
    this.logMigrationSummary(jobParams);
  }

  private async syncSystemUITranslations(heartbeat: HeartbeatCallback): Promise<void> {
    const tenantNames = Object.keys(this.deps.tenantsManager.tenants);
    this.deps.logger.info('Starting System UI translations sync', { tenants: tenantNames });

    await tenantNames.reduce(async (previous, tenantName) => {
      await previous;
      await this.deps.syncSystemUITranslationsTenant(tenantName);
      await heartbeat();
    }, Promise.resolve());

    this.deps.logger.info('System UI translations sync complete');
  }

  private logMigrationSummary(jobParams: NormalizedParams): void {
    const summary = [
      'Migration run complete',
      `  Mongo data migrations applied: [${jobParams.results.appliedDataDeltas.join(', ') || 'none'}]`,
      `  Postgres migrations applied: [${jobParams.results.appliedSchemaDeltas.join(', ') || 'none'}]`,
      `  Reindexed tenants: [${jobParams.reindexTenants.join(', ') || 'none'}]`,
    ].join('\n');

    this.deps.logger.info(summary);
  }

  /**
   * A job that ran to completion can be overtaken by a migration deployed while it was running:
   * the running job already passed its start-of-job pending check, and `MigrationService.run()`
   * skips dispatching while it exists. Re-check here and, if new work appeared, dispatch a fresh
   * job so the deploy does not leave it stranded until the next run.
   */
  private async dispatchIfNewWorkAppeared(
    jobParams: NormalizedParams,
    schemaVersion: number
  ): Promise<boolean> {
    if (await this.hasNewMongoMigration(schemaVersion)) {
      await this.dispatchNextMigrationJob(jobParams);
      return true;
    }

    if (await this.hasNewPostgresMigrations()) {
      await this.dispatchNextMigrationJob(jobParams);
      return true;
    }

    return false;
  }

  private async hasNewMongoMigration(schemaVersion: number): Promise<boolean> {
    const nextDelta = await this.getNextGlobalDelta(schemaVersion);
    if (nextDelta === null) return false;

    this.deps.logger.info(
      `New Mongo data migrations appeared during this run, dispatching a migration job (next delta ${nextDelta})`,
      { delta: nextDelta }
    );
    return true;
  }

  private async hasNewPostgresMigrations(): Promise<boolean> {
    const { pending } = await this.deps.pgMigrator.status();
    if (pending.length === 0) return false;

    this.deps.logger.info(
      'New Postgres migrations appeared during this run, dispatching a migration job',
      { pending: pending.map(({ delta }) => delta) }
    );
    return true;
  }

  private async dispatchNextMigrationJob(jobParams: NormalizedParams): Promise<void> {
    await this.deps.dispatcher.dispatch(MigrationJob, {
      reindexTenants: [],
      results: jobParams.results,
      correlationId: jobParams.correlationId,
    });
  }

  /**
   * A job that applied migrations does not reindex: it dispatches a job that only reindexes. The
   * migrations are recorded by now, so a retry of a failed reindex finds nothing pending; it knows
   * which tenants to reindex only from the params it was dispatched with.
   */
  private async handOffReindex(
    jobParams: NormalizedParams,
    appliedAtStart: number
  ): Promise<boolean> {
    if (jobParams.reindexTenants.length === 0) return false;
    if (MigrationJob.appliedCount(jobParams) === appliedAtStart) return false;

    this.deps.logger.info(
      `Dispatching a migration job to reindex tenants: [${jobParams.reindexTenants.join(', ')}]`,
      { tenants: jobParams.reindexTenants }
    );
    await this.deps.dispatcher.dispatch(MigrationJob, {
      reindexTenants: jobParams.reindexTenants,
      results: jobParams.results,
      correlationId: jobParams.correlationId,
    });
    return true;
  }

  private static appliedCount({ results }: NormalizedParams): number {
    return results.appliedDataDeltas.length + results.appliedSchemaDeltas.length;
  }

  private async reindexTenants(tenantNames: string[], heartbeat: HeartbeatCallback): Promise<void> {
    for (const tenantName of tenantNames) {
      // eslint-disable-next-line no-await-in-loop
      await this.deps.tenantsManager.run(async () => {
        const tenant = this.deps.tenantsManager.current();
        if (await this.deps.runner.tenantExists(tenant)) {
          await this.reindexTenant(tenant);
        } else {
          this.deps.logger.info(
            `Skipping reindex for tenant '${tenantName}': no settings collection, tenant is not ready`
          );
        }
      }, tenantName);
      // eslint-disable-next-line no-await-in-loop
      await heartbeat();
    }
  }

  private async reindexTenant(tenant: Tenant): Promise<void> {
    await this.deps.tenantsManager.setMaintenance(tenant.name, true);
    this.deps.logger.info(`Tenant '${tenant.name}' set to maintenance mode for reindex`);

    try {
      await this.deps.reindexTenant();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.deps.logger.error(
        `Reindex failed for tenant '${tenant.name}', keeping maintenance mode: ${message}`
      );
      throw error;
    }

    await this.deps.tenantsManager.setMaintenance(tenant.name, false);
    this.deps.logger.info(`Tenant '${tenant.name}' removed from maintenance mode after reindex`);
  }
}

export { MigrationJob };
export type { MigrationJobDeps, MigrationJobParams, MigrationJobResults };
