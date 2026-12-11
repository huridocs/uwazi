import type { Argv } from 'yargs';
import { z } from 'zod';
import { LazyModule } from '../../routing/LazyModule.js';
import type { CliArgv, Route } from '../../routing/Route.js';
import type { CutoverToPostgresInput, CutoverToPostgresOutput } from '../contracts.js';

const CutoverInputSchema = z
  .object({
    force: z.boolean().optional(),
    settleSeconds: z.number().int().nonnegative().optional(),
    settleTimeout: z.number().int().positive().optional(),
  })
  .strict();
type CutoverInput = z.infer<typeof CutoverInputSchema>;

const cutoverOptions = (y: Argv): Argv =>
  y
    .option('force', {
      type: 'boolean',
      default: false,
      describe: 'Copy collections even when the Postgres table already has data',
    })
    .option('settle-seconds', {
      type: 'number',
      describe: 'Seconds without a Mongo write before copying a tenant (0 skips the wait)',
    })
    .option('settle-timeout', {
      type: 'number',
      default: 300,
      describe: 'Seconds to wait for a tenant to become quiet before failing',
    });

const cutoverFromFlags = (argv: CliArgv, request: unknown): unknown => {
  const merged = { ...(request as Record<string, unknown>) };
  if (argv.force) merged.force = true;
  if (argv['settle-seconds'] !== undefined) merged.settleSeconds = argv['settle-seconds'];
  if (argv['settle-timeout'] !== undefined) merged.settleTimeout = argv['settle-timeout'];
  return merged;
};

/** Copies every Mongo collection, job, session and tenant registry into Postgres for a self-hoster. */
class CutoverToPostgresRoute implements Route<CutoverInput, CutoverToPostgresOutput> {
  readonly command = ['cutover-to-postgres'];

  readonly describe = 'Copy every Mongo collection, job, session and tenant into Postgres';

  readonly tenancy = 'none';

  readonly needs = { redis: false, sessions: false };

  /** No `--request` of its own: `--force` and the settle flags carry the only input. */
  readonly request = z.object({}).strict();

  readonly input = CutoverInputSchema;

  readonly fieldMap = {};

  readonly options = cutoverOptions;

  readonly requestFromFlags = cutoverFromFlags;

  readonly errors = new LazyModule(
    async () => (await import('../errors/MigrationErrors.js')).MigrationErrors.categories
  );

  private readonly controller = new LazyModule(
    async () => import('../controllers/CutoverToPostgresController.js')
  );

  async handle(input: CutoverToPostgresInput): Promise<CutoverToPostgresOutput> {
    const { CutoverToPostgresController } = await this.controller.get();
    return CutoverToPostgresController.handle(input);
  }
}

export { CutoverToPostgresRoute };
