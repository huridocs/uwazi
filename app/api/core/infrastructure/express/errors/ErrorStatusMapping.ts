import type { ApplicationError, ExternalServiceError, Params, ValidationError } from '#errors';
import { HttpErrorStatus } from './HttpErrorStatus.js';

/** Only contract errors: the legacy handler ignores a status assigned to anything else. */
type ContractErrorClass = abstract new (
  ...args: never[]
) => ApplicationError<Params> | ValidationError | ExternalServiceError;

/** Checked in order: list a subclass before its parent. */
type ErrorStatusMappings = [ContractErrorClass, number][];

class ErrorStatusMapping {
  static assign(error: unknown, mappings: ErrorStatusMappings) {
    if (!(error instanceof Error)) return;

    const match = mappings.find(([errorClass]) => error instanceof errorClass);
    if (match) HttpErrorStatus.assign(error, match[1]);
  }
}

export { ErrorStatusMapping };
export type { ErrorStatusMappings };
