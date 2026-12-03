import Ajv from 'ajv';
import { ZodError } from 'zod';
import { AjvValidationError } from './AjvValidationError.js';
import { MalformedRequestBody } from './MalformedRequestBody.js';
import { ZodValidationError } from './ZodValidationError.js';

/**
 * Errors of the libraries that check requests, in the terms of the error contract. Controllers
 * already translate their own; this covers V1 routes and the body parser.
 */
class LibraryError {
  /** Any other error is returned as it is. */
  static toContractError(error: unknown): unknown {
    if (error instanceof ZodError) return ZodValidationError.from(error);
    if (error instanceof Ajv.ValidationError) return AjvValidationError.from(error);
    if (MalformedRequestBody.isCausedBy(error)) return new MalformedRequestBody(error);
    return error;
  }
}

export { LibraryError };
