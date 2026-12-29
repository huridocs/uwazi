import {
  DatavizInvalidQueryError,
  DatavizLiveNotAllowedError,
  DatavizNotFoundError,
} from '#api/dataviz.v2/domain/errors.js';

/** Errors a retry cannot fix. By class: each text of an invalid query has its own code. */
const NON_RETRYABLE_DATAVIZ_REFRESH_ERRORS = [
  DatavizNotFoundError,
  DatavizInvalidQueryError,
  DatavizLiveNotAllowedError,
];

const isNonRetryableDatavizRefreshError = (error: unknown): boolean =>
  NON_RETRYABLE_DATAVIZ_REFRESH_ERRORS.some(errorClass => error instanceof errorClass);

export { isNonRetryableDatavizRefreshError, NON_RETRYABLE_DATAVIZ_REFRESH_ERRORS };
