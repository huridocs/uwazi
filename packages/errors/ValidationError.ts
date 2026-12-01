import { Template } from './Template.js';
import type { Params } from './Template.js';

type FieldErrorInit = {
  /** JSON Pointer to the offending field, e.g. `/metadata/date`. */
  pointer: string;
  code: string;
  /** English text with `{placeholders}`; the translation key. */
  template: string;
  params?: Params;
};

type FieldError = FieldErrorInit & {
  /** `template` with `params` filled in. */
  message: string;
};

/** Input failed validation. Carries every offending field, not only the first. */
class ValidationError extends Error {
  readonly errors: FieldError[];

  constructor(errors: FieldErrorInit[], options?: { cause?: unknown }) {
    super('validation failed', options);
    this.name = 'ValidationError';
    this.errors = errors.map(error => ({
      ...error,
      message: Template.interpolate(error.template, error.params),
    }));
  }
}

export { ValidationError };
export type { FieldError, FieldErrorInit };
