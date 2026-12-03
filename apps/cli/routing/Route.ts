import type { Argv } from 'yargs';
import type { z } from 'zod';
import type { ErrorCategoryMappings, FieldMap } from '../errors/ErrorMapper.js';
import type { ConnectionNeeds } from '../runtime/CliConnections.js';
import type { Tenancy } from '../tenancy/TenantOptions.js';
import type { LazyModule } from './LazyModule.js';

type CliArgv = Record<string, unknown>;

/**
 * One CLI command, e.g. `uwazi users list`. The CLI counterpart of an Express route plus its
 * controller: it declares the JSON its `--request` takes and calls the use case.
 * Tenant flags and tenant context are not its business: it declares `tenancy` and runs inside
 * whatever tenant the TenantMiddleware selected.
 */
interface Route<Input = unknown, Output = unknown> {
  /** Full command path, e.g. `['db', 'blank-state', 'dump']`. */
  command: string[];
  describe: string;
  tenancy: Tenancy;
  needs: ConnectionNeeds;
  /** Validates `--request` before any connection opens; `--schema` prints it as JSON schema. */
  request: z.ZodTypeAny;
  /** Validates the command's full input — `--request` merged with route flags. Defaults to `request`. */
  input?: z.ZodType<Input, z.ZodTypeDef, unknown>;
  /** Domain field → request field, for domain errors whose path is not the request's. */
  fieldMap: FieldMap;
  /**
   * Category of the errors this command can fail with; unlisted ones are a `rule_violation`.
   * Lazy for the same reason controllers are: the error classes live in the backend.
   */
  errors?: LazyModule<ErrorCategoryMappings>;
  /** Extra command-line flags, added alongside `--request`, `--tenant` and `--schema`. */
  options?: (y: Argv) => Argv;
  /** Combines the extra flags with the parsed `--request` JSON into the command's input. */
  requestFromFlags?: (argv: CliArgv, request: unknown) => unknown;
  handle(input: Input): Promise<Output>;
}

export type { CliArgv, Route };
