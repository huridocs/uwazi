import type { ZodError } from 'zod';
import { ValidationError } from '#errors';

/** The contract's view of a request that failed its Zod schema. */
class ZodValidationError {
  static from(error: ZodError): ValidationError {
    return new ValidationError(
      error.issues.map(({ path, code, message }) => ({
        pointer: path.map(segment => `/${ZodValidationError.escape(segment)}`).join(''),
        code,
        template: message,
      })),
      { cause: error }
    );
  }

  /** JSON Pointer reserves `~` and `/` (RFC 6901). */
  private static escape(segment: string | number) {
    return String(segment).replaceAll('~', '~0').replaceAll('/', '~1');
  }
}

export { ZodValidationError };
