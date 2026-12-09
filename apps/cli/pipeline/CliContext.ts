import type { ErrorCategoryMappings } from '../errors/ErrorMapper.js';
import type { TenantSelection } from '../tenancy/TenantOptions.js';

/** What flows through the pipeline for one command invocation. */
type CliContext<Input = unknown> = {
  route: string;
  input: Input;
  json: boolean;
  /** Absent for commands that are not tenant-scoped. */
  tenants?: TenantSelection;
  /** How a failure of this command is categorised; tenant errors only, when absent. */
  errors?: ErrorCategoryMappings;
  result?: unknown;
};

export type { CliContext };
