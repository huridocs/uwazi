import { ApplicationError, ExternalServiceError, ValidationError } from '#errors';
import type { ProblemDetails } from '#shared/apiClient/ProblemDetails.js';
import { DependentServiceUnavailable } from './DependentServiceUnavailable.js';
import { FieldPointer } from './FieldPointer.js';
import { HttpErrorStatus } from './HttpErrorStatus.js';

type LogLevel = 'debug' | 'warning';

/**
 * The legacy fields stay next to the problem details until the client reads only the latter:
 * the legacy client translates `error` as a key and shows `prettyMessage`.
 */
type ErrorResponseBody = ProblemDetails & {
  error: string;
  prettyMessage: string;
};

const VALIDATION_FAILED = 'validation failed';

/**
 * The HTTP response for an error that belongs to the error contract. Any other error returns
 * `undefined` and stays with the legacy handler.
 */
class ErrorResponse {
  readonly status: number;

  readonly body: ErrorResponseBody;

  readonly headers: Record<string, string>;

  readonly logLevel: LogLevel;

  private constructor(init: {
    status: number;
    body: ErrorResponseBody;
    headers: Record<string, string>;
    logLevel: LogLevel;
  }) {
    this.status = init.status;
    this.body = init.body;
    this.headers = init.headers;
    this.logLevel = init.logLevel;
  }

  static for(error: unknown, requestId?: string): ErrorResponse | undefined {
    const withRequestId = requestId ? { requestId } : {};

    if (error instanceof ValidationError) {
      return ErrorResponse.forValidation(error, withRequestId);
    }
    if (error instanceof ApplicationError) {
      return ErrorResponse.forApplication(error, withRequestId);
    }
    if (error instanceof ExternalServiceError) {
      return ErrorResponse.forExternalService(error, withRequestId);
    }
    return undefined;
  }

  /** A controller that found nothing to answer with: there is no error to map. */
  static notFound(detail: string, requestId?: string): ErrorResponse {
    return new ErrorResponse({
      status: 404,
      body: {
        error: detail,
        prettyMessage: detail,
        ...(requestId ? { requestId } : {}),
        type: 'not_found',
        status: 404,
        message: detail,
      },
      headers: {},
      logLevel: 'debug',
    });
  }

  private static forValidation(error: ValidationError, withRequestId: { requestId?: string }) {
    const status = HttpErrorStatus.of(error) ?? 422;
    const lines = error.errors.map(({ pointer, message }) =>
      pointer ? `${pointer}: ${message}` : message
    );

    return new ErrorResponse({
      status,
      body: {
        // Controllers always answered the generic text with their 422; V1 routes, which map to
        // 400, the text of the error.
        error: status === 422 ? VALIDATION_FAILED : error.message,
        prettyMessage: [VALIDATION_FAILED, ...lines].join('\n'),
        validations: error.errors.map(({ pointer, message, type }) => ({
          instancePath: FieldPointer.toJsonPointer(pointer),
          message,
          keyword: type,
        })),
        ...withRequestId,
        type: 'validation_error',
        status,
        errors: error.errors.map(({ pointer, type, template, params }) => ({
          pointer,
          type,
          message: template,
          ...(params ? { params } : {}),
          instancePath: FieldPointer.toJsonPointer(pointer),
          keyword: type,
        })),
      },
      headers: {},
      logLevel: 'debug',
    });
  }

  private static forApplication(error: ApplicationError, withRequestId: { requestId?: string }) {
    const status = HttpErrorStatus.of(error) ?? 400;

    return new ErrorResponse({
      status,
      body: {
        error: error.message,
        prettyMessage: error.message,
        ...withRequestId,
        type: error.code,
        status,
        message: error.template,
        params: error.params,
      },
      headers: {},
      logLevel: 'debug',
    });
  }

  private static forExternalService(
    error: ExternalServiceError,
    withRequestId: { requestId?: string }
  ) {
    const status = HttpErrorStatus.of(error) ?? 503;
    const shown = error.template ? error : new DependentServiceUnavailable(error);
    const text = shown.template ?? '';
    const headers: Record<string, string> =
      error.retryAfterMs === undefined
        ? {}
        : { 'Retry-After': String(Math.ceil(error.retryAfterMs / 1000)) };

    return new ErrorResponse({
      status,
      body: {
        error: text,
        prettyMessage: text,
        ...withRequestId,
        type: shown.code,
        status,
        message: text,
        params: {},
        retryable: true,
      },
      headers,
      logLevel: 'warning',
    });
  }
}

export { ErrorResponse };
export type { ErrorResponseBody };
