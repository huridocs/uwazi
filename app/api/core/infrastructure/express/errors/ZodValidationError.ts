import type { ZodError } from 'zod';
import { ValidationError } from '#errors';
import { FieldPointer } from './FieldPointer.js';

/** The contract's view of a request that failed its Zod schema. */
class ZodValidationError {
  static from(error: ZodError): ValidationError {
    return new ValidationError(
      error.issues.map(({ path, code, message }) => ({
        pointer: FieldPointer.fromPath(path),
        type: code,
        template: message,
      })),
      { cause: error }
    );
  }
}

export { ZodValidationError };
