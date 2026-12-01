import type { ApiValidation } from './ApiError.js';

type ProblemParams = Record<string, string | number | boolean>;

type ProblemFieldError = {
  /** JSON Pointer to the offending field, e.g. `/metadata/date`. */
  pointer: string;
  code: string;
  /** English text with `{placeholders}`; the translation key. */
  template: string;
  params?: ProblemParams;
  /** `template` with `params` filled in; the fallback when there is no translation. */
  message: string;
  /** @deprecated legacy name of `pointer`, kept while API clients migrate. */
  instancePath?: string;
  /** @deprecated legacy name of `code`, kept while API clients migrate. */
  keyword?: string;
};

/**
 * RFC 9457 problem details, as the API sends them for an error. The backend writes this body and
 * the client reads it, so both import this one definition.
 *
 * - `type` is a stable identifier to branch on.
 * - `template` + `params` are the translation key and its values; `detail` is the English
 *   fallback with the values filled in.
 */
type ProblemDetails = {
  type: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  template?: string;
  params?: ProblemParams;
  errors?: ProblemFieldError[];
  requestId?: string;
  retryable?: boolean;
  /** @deprecated legacy shape of `errors`, kept until the client reads `errors`. */
  validations?: ApiValidation[];
};

export type { ProblemDetails, ProblemFieldError, ProblemParams };
