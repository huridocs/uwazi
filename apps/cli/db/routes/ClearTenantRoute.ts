import type { Argv } from 'yargs';
import { z } from 'zod';
import { LazyModule } from '../../routing/LazyModule.js';
import type { CliArgv, Route } from '../../routing/Route.js';
import type { ClearTenantOutput } from '../contracts.js';

const ClearInputSchema = z.object({ reindex: z.boolean().optional() }).strict();
type ClearInput = z.infer<typeof ClearInputSchema>;

const clearOptions = (y: Argv): Argv =>
  y.option('reindex', {
    type: 'boolean',
    default: true,
    describe: 'Reindex the tenant after clearing (use --no-reindex to skip)',
  });

const mergeFlags = (argv: CliArgv, request: unknown): unknown => {
  const merged = { ...(request as Record<string, unknown>) };
  if (argv.reindex === false) merged.reindex = false;
  return merged;
};

/** Deletes every row of a tenant's PostgreSQL data, keeping the registry row; `--no-reindex` skips reindexing. */
class ClearTenantRoute implements Route<ClearInput, ClearTenantOutput> {
  readonly command = ['db', 'clear'];

  readonly describe = "Delete every row of a tenant's PostgreSQL data, keeping the registry row";

  readonly tenancy = 'single';

  readonly needs = { redis: false, sessions: false, postgresAdmin: true };

  readonly request = ClearInputSchema;

  readonly options = clearOptions;

  readonly requestFromFlags = mergeFlags;

  readonly fieldMap = {};

  readonly errors = new LazyModule(
    async () => (await import('../BackupErrors.js')).BackupErrors.categories
  );

  private readonly controller = new LazyModule(
    async () => import('../controllers/ClearTenantController.js')
  );

  async handle(input: ClearInput): Promise<ClearTenantOutput> {
    const { ClearTenantController } = await this.controller.get();
    return ClearTenantController.handle(input);
  }
}

export { ClearTenantRoute };
