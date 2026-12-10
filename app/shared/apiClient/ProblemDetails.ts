import type { ApiValidation } from './ApiError.js';

type ProblemParams = Record<string, string | number | boolean>;

type ProblemFieldError = {
  /** Dotted path to the offending field, e.g. `body.date`; empty for the whole input. */
  pointer: string;
  /** Stable identifier of the failure; the translation key. */
  type: string;
  /** English text with `{placeholders}`. */
  template: string;
  params?: ProblemParams;
  /** `template` with `params` filled in; the fallback when there is no translation. */
  message: string;
  /** @deprecated `pointer` as a JSON Pointer (`/body/date`), kept while API clients migrate. */
  instancePath?: string;
  /** @deprecated legacy name of `type`, kept while API clients migrate. */
  keyword?: string;
};

/**
 * RFC 9457 problem details, as the API sends them for an error. The backend writes this body and
 * the client reads it, so both import this one definition.
 *
 * - `type` is a stable identifier to branch on, and the translation key.
 * - `params` fill the translation's placeholders; `template` is the English text they fill, and
 *   `detail` the English fallback with the values filled in.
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
