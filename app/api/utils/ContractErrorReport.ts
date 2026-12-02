import { ValidationError } from '#errors';
import { ErrorResponse } from '#api/core/infrastructure/express/errors/ErrorResponse.js';

/**
 * What `handleError` reports for a contract error. HTTP requests never need it: the error
 * middleware answers those.
 */
class ContractErrorReport {
  static for(error: unknown) {
    const response = ErrorResponse.for(error);
    if (!response) return undefined;

    const { status, logLevel, body } = response;
    return {
      code: status,
      message: error instanceof ValidationError ? error.message : body.error,
      prettyMessage: body.prettyMessage,
      logLevel,
      ...(body.validations ? { validations: body.validations } : {}),
    };
  }
}

export { ContractErrorReport };
